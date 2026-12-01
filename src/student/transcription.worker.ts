import {pipeline,env,type AutomaticSpeechRecognitionPipeline} from "@huggingface/transformers";

env.allowLocalModels=false;
env.backends.onnx.wasm!.numThreads=1;
let recognizer:Promise<AutomaticSpeechRecognitionPipeline>|undefined;
self.onmessage=async(event:MessageEvent<{id:number;samples:Float32Array;language:string}>)=>{
  const {id,samples,language}=event.data;
  const progress=(message:string)=>self.postMessage({id,progress:message});
  try{
    if(!recognizer){
      progress("Loading speech model for the first use…");
      recognizer=pipeline("automatic-speech-recognition","onnx-community/whisper-tiny",{
        device:"wasm",dtype:"q8",
        progress_callback:event=>{if(event.status==="progress")progress("Downloading speech model… "+Math.round(event.progress)+"%");},
      }).catch(error=>{recognizer=undefined;throw error;});
    }
    const model=await recognizer;
    progress("Transcribing your question…");
    const result=await model(samples,{...(language==="en"?{language:"english"}:{}),task:"transcribe",chunk_length_s:30,stride_length_s:5});
    const text=(Array.isArray(result)?result[0].text:result.text).trim();
    if(!text)throw Error("No speech found.");
    self.postMessage({id,text});
  }catch{
    self.postMessage({id,error:"The speech model could not read this recording. Check your connection and try again."});
  }
};
