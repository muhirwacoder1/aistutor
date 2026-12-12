import type { Language, ReviewItem, TurnOutput } from "../packages/protocol";
export type { Language, ReviewItem, TurnOutput };
// Existing curriculum, assignment and saved-work keys only. These do not set the tutor’s level.
export const grade = import.meta.env.VITE_TR_GRADE || "P4";
export const course = import.meta.env.VITE_TR_COURSE || "Mathematics";
export type Role = "teacher" | "student" | "admin";
export type Batch = { title: string; language: "en" | "rw"; pages: { page: number; text: string }[] };
export type Exercise={title:string;question:string;choices:string[];correct:number};
export type Assignment=Omit<Exercise,"correct">&{id:string;result?:boolean};
export type Mark={student:string;name:string;course:string;topic:string;correct:boolean};
export type Workspace = {
  setSchoolMember?: (subject:string, role:"student" | "teacher") => Promise<null>;
  assignments?:Assignment[]; marks?:Mark[]; assign?:(exercise:Exercise)=>Promise<void>; submit?:(id:string,choice:number)=>Promise<boolean>;
  realtime?:boolean;
  askAudio?:import('./student/audioTurn').AskAudio;
  transcribe?:(audio:string,language:Language,progress?:(message:string)=>void)=>Promise<string>;
  synthesize?:(text:string)=>Promise<ArrayBuffer>;
  learnerId?:string; firstName?:string; readDrawing?:(image:string)=>Promise<string>; sample: boolean; school: string; role: Role; rows: ReviewItem[];
  askFile?:(question:string,language:Language,passage:{name:string;page:number;text:string})=>Promise<TurnOutput>;
  ask: (text: string, language: Language) => Promise<TurnOutput>;
  review: (row: ReviewItem) => Promise<void>;
  add: (batch: Batch) => Promise<number>;
  more?: () => void; busy?: boolean;
};
