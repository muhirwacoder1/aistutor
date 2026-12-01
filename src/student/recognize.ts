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
    const lang=await fetch(english);
    if(!lang.ok)throw Error("The photo reader could not load. Please try again.");
    const data=new Uint8Array(await lang.arrayBuffer());
    const worker=await createWorker([{code:"eng",data}],OEM.LSTM_ONLY,{
      workerPath:workerURL,corePath:coreURL,workerBlobURL:false,errorHandler:()=>{},
    });
    try{return (await worker.recognize(canvas)).data.text.trim();}
    finally{await worker.terminate();}
  }finally{image.close();}
}
