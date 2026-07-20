import os
import uuid
import subprocess
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from groq import Groq

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

GROQ_API_KEY = os.environ.get("GROQ_API_KEY")
client = Groq(api_key=GROQ_API_KEY, timeout=120.0)

@app.post("/transcribe-video/")
async def transcribe_video(file: UploadFile = File(...)):
    orig_ext = os.path.splitext(file.filename)[1].lower() or ".mp4"
    unique_id = uuid.uuid4().hex
    
    video_path = f"temp_input_{unique_id}{orig_ext}"
    audio_path = f"temp_extracted_{unique_id}.mp3" # Standard MP3 output for Groq
    
    try:
        # 1. Incoming video chunk ko safe disk space par save karein
        content = await file.read()
        with open(video_path, "wb") as buffer:
            buffer.write(content)
            
        print(f"[BACKEND LOG] Video written. Size: {os.path.getsize(video_path)} bytes")

        # 2. 🚀 FFmpeg SUBPROCESS EXECUTION (image_fb4584.png static configuration)
        # Yeh line Apple .MOV ke dynamic blocks ko decode karke standard mp3 banayegi
        command = [
            'ffmpeg', '-y', 
            '-i', video_path, 
            '-vn', 
            '-ar', '44100', 
            '-ac', '2', 
            '-b:a', '192k', 
            audio_path
        ]
        
        print(f"[FFMPEG STARTING] Processing file wrapper layout...")
        result = subprocess.run(command, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        
        if result.returncode != 0:
            print(f"--- FFmpeg Crash Trace ---\n{result.stderr}\n")
            raise Exception("FFmpeg audio sample description trace conversion layer failed.")

        print(f"[FFMPEG SUCCESS] Extraction synchronized size: {os.path.getsize(audio_path)} bytes")

        # 3. Clear standard MP3 layout send karein Groq Whisper ko
        with open(audio_path, "rb") as audio_file:
            transcription = client.audio.transcriptions.create(
                file=(f"audio_{unique_id}.mp3", audio_file),
                model="whisper-large-v3",
                response_format="text",
                temperature=0.0
            )
        return {"success": True, "script": transcription}

    except Exception as e:
        print(f"[FATAL BACKEND ERROR]: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))
        
    finally:
        # File System clean-up loop
        if os.path.exists(video_path):
            try: os.remove(video_path)
            except: pass
        if os.path.exists(audio_path):
            try: os.remove(audio_path)
            except: pass

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)