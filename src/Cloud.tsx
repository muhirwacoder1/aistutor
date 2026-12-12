import { ClerkProvider, SignInButton, UserButton, useUser, useAuth } from "@clerk/react";
import { useConvexAuth, useAction, useMutation, useQuery, ConvexReactClient } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { makeFunctionReference } from "convex/server";
import { useEffect, useState } from "react";
import {browserTranscribe} from "./student/transcribe";
import { Brand, Room } from "./Room";
import { Sample } from "./Sample";
import { course, grade, type Role, type ReviewItem, type Batch, type Language, type TurnOutput,type Exercise,type Assignment,type Mark } from "./model";

const assignRef=makeFunctionReference<"mutation",Exercise&{grade:string;course:string},string>("school:assignExercise");
const assignmentsRef=makeFunctionReference<"query",{grade:string;course:string},Assignment[]>("school:assignedExercises");
const submitRef=makeFunctionReference<"mutation",{id:string;choice:number},boolean>("school:submitExercise");
const marksRef=makeFunctionReference<"query",{},Mark[]>("school:recentMarks");
const me = makeFunctionReference<"query", {}, {role:Role;school:string;realtime?:boolean;openRouterTest?:boolean}|null>("school:whoAmI");
type Pagination = {paginationOpts:{numItems:number;cursor:string|null}};
type PageResult = { items:ReviewItem[]; cursor:string|null };
const shelf = makeFunctionReference<"query", Pagination&{grade:string;course:string}, PageResult>("school:shelf");
const desk = makeFunctionReference<"query", Pagination, PageResult>("school:reviewPage");
const ask = makeFunctionReference<"action",{question:string;language:Language;grade:string;course:string},TurnOutput>("school:askGemini");
const fileRef=makeFunctionReference<"action",{question:string;language:Language;name:string;page:number;text:string},TurnOutput>("school:askFile");
const ttsRef=makeFunctionReference<"action",{text:string},ArrayBuffer>("school:testReadAloud");
const transcribe=makeFunctionReference<"action",{image:string},string>("school:readDrawing");
const add = makeFunctionReference<"mutation",Batch&{grade:string;course:string;importKey:string},{count:number}>("school:addPages");
const publish = makeFunctionReference<"mutation",{id:string;nextStatus:"pending"|"published"},ReviewItem>("school:publish");

function Workspace({role,school,realtime,openRouterTest,learnerId}:{role:Role;school:string;learnerId:string;realtime?:boolean;openRouterTest?:boolean}){
  const {getToken,sessionClaims}=useAuth();
  const [cursor,setCursor]=useState<string|null>(null);
  const [previous,setPrevious]=useState<ReviewItem[]>([]);
  const paginationOpts={numItems:20,cursor};
  const setMember = useMutation(makeFunctionReference<"mutation", {subject:string; role:"student"|"teacher"}, null>("school:setSchoolMember"));
  const assign=useMutation(assignRef),submit=useMutation(submitRef);
  const assignments=useQuery(assignmentsRef,role==="student"?{grade,course}:"skip");
  const marks=useQuery(marksRef,role!=="student"?{}:"skip");
  const lessons=useQuery(shelf,role==="student"?{paginationOpts,grade,course}:"skip");
  const reviews=useQuery(desk,role!=="student"?{paginationOpts}:"skip");
  const page=role!=="student"?reviews:lessons;
  const {user}=useUser(),read=useAction(transcribe),tts=useAction(ttsRef);
  const fileTutor=useAction(fileRef),askTutor=useAction(ask),addPages=useMutation(add),publishPage=useMutation(publish);
  const rows=[...new Map([...previous,...page?.items??[]].map(r=>[r.id,r])).values()];
  return <Room account={<UserButton/>} workspace={{role,school,realtime,learnerId,setSchoolMember:role==="admin"?(subject,role)=>setMember({subject,role}):undefined,askAudio:async(input,signal)=>{
    const token=await getToken(sessionClaims?.aud==='convex'?{}:{template:'convex'});
    if(!token)throw Error('Sign in again to use Talk.');
    const cloud=new URL(window.TR_CONFIG?.convexUrl || import.meta.env.VITE_CONVEX_URL);
    cloud.hostname=cloud.hostname.replace(/\.convex\.cloud$/,'.convex.site');
    return fetch(new URL('/talk',cloud),{method:'POST',signal,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(input)});
  },transcribe:browserTranscribe,synthesize:openRouterTest?text=>tts({text}):undefined,askFile:(question,language,passage)=>fileTutor({question,language,...passage}),assignments,marks,assign:async exercise=>{await assign({...exercise,grade,course});},submit:(id,choice)=>submit({id,choice}),firstName:user?.firstName??undefined,readDrawing:image=>read({image}),sample:false,rows,busy:page===undefined,
    more:page?.cursor?()=>{setPrevious(rows);setCursor(page.cursor);}:undefined,
    ask:(question,language)=>askTutor({question,language,grade,course}),
    review:async row=>{const result=await publishPage({id:row.id,nextStatus:row.status==="pending"?"published":"pending"});setPrevious(old=>old.map(r=>r.id===result.id?result:r));},
    add:async batch=>{const data={...batch,grade,course};const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify(data)));
      const importKey=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,"0")).join("");const result=await addPages({...data,importKey});setPrevious([]);setCursor(null);return result.count;},
  }}/>;
}
function Entry(){
  const {isLoaded,isSignedIn,userId}=useAuth();
  const {isLoading,isAuthenticated}=useConvexAuth();
  const person=useQuery(me,isAuthenticated?{}:"skip");
  if (!isLoaded || (isSignedIn && (isLoading || (isAuthenticated && person===undefined)))) return <div className="gate" role="status"><Brand/><p>Opening your workspace…</p></div>;
  if(!isSignedIn)return <Sample account={<SignInButton mode="modal"><button className="rail-sign">Sign in</button></SignInButton>}/>;
  if(!isAuthenticated || !person)return <div className="gate"><Brand/><h1>{isAuthenticated?"Membership pending":"Connection unavailable"}</h1><p>{isAuthenticated?"Your school administrator can assign your account to a workspace.":"Your Clerk session could not connect to Convex. Check the Convex integration and sign in again."}</p>{isAuthenticated && <p>Share your account ID with your school administrator: <code>{userId}</code></p>}<UserButton/></div>;
  return <Workspace key={JSON.stringify([userId,person.role,person.school])} learnerId={userId!} {...person}/>;
}
export default function Cloud({url,publishableKey}:{url:string;publishableKey:string}){
  const [client]=useState(()=>new ConvexReactClient(url));
  useEffect(()=>()=>{void client.close();},[client]);
  return <ClerkProvider publishableKey={publishableKey}><ConvexProviderWithClerk client={client} useAuth={useAuth}><Entry/></ConvexProviderWithClerk></ClerkProvider>;
}
