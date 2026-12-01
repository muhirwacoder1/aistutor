import {createWorker,OEM} from "tesseract.js";
import workerURL from "tesseract.js/dist/worker.min.js?url";
import coreURL from "tesseract.js-core/tesseract-core-lstm.wasm.js?url";
import english from "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url";

/** OCR runs on the student's device. Load the engine only for a photo attachment. */
export async function recognize(file:File){
  const image=await createImageBitmap(file);
  try{
    const scale=Math.min(1,2000/Math.max(image.width,image.height));
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    const context=canvas.getContext("2d")!;context.fillStyle="white";context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const langPath=new URL(".",new URL(english,window.location.href)).href;
    let worker:Awaited<ReturnType<typeof createWorker>>|undefined;
    let ended=false;
    let rejectFailure:(reason:Error)=>void=()=>{};
    const failure=new Promise<never>((_,reject)=>{rejectFailure=reject;});
    const timeout=window.setTimeout(()=>rejectFailure(Error("Photo reading timed out. Try a smaller, clearer photo.")),45000);
    const process=async()=>{
      worker=await createWorker("eng",OEM.LSTM_ONLY,{workerPath:workerURL,corePath:coreURL,langPath,workerBlobURL:false,
        errorHandler:()=>rejectFailure(Error("The photo could not be read. Try a clearer image or a text document."))});
      if(ended){await worker.terminate();return "";}
      return (await worker.recognize(canvas)).data.text.trim();
    };
    try{return await Promise.race([process(),failure]);}
    finally{ended=true;clearTimeout(timeout);if(worker)await worker.terminate();}
  }finally{image.close();}
}
