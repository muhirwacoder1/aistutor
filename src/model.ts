import type { Language, ReviewItem, TurnOutput } from "../packages/protocol";
export type { Language, ReviewItem, TurnOutput };
export const grade = import.meta.env.VITE_TR_GRADE || "P4";
export const course = import.meta.env.VITE_TR_COURSE || "Mathematics";
export type Role = "teacher" | "student";
export type Batch = { title: string; language: "en" | "rw"; pages: { page: number; text: string }[] };
export type Exercise={title:string;question:string;choices:string[];correct:number};
export type Assignment=Omit<Exercise,"correct">&{id:string;result?:boolean};
export type Mark={student:string;name:string;course:string;topic:string;correct:boolean};
export type Workspace = {
  assignments?:Assignment[]; marks?:Mark[]; assign?:(exercise:Exercise)=>Promise<void>; submit?:(id:string,choice:number)=>Promise<boolean>;
  synthesize?:(text:string)=>Promise<ArrayBuffer>;
  firstName?:string; readDrawing?:(image:string)=>Promise<string>; sample: boolean; school: string; role: Role; rows: ReviewItem[];
  askFile?:(question:string,language:Language,passage:{name:string;page:number;text:string})=>Promise<TurnOutput>;
  ask: (text: string, language: Language) => Promise<TurnOutput>;
  review: (row: ReviewItem) => Promise<void>;
  add: (batch: Batch) => Promise<number>;
  more?: () => void; busy?: boolean;
};
