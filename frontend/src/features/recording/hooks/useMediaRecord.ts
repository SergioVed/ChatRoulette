import {useRef} from "react";
import {useUserContext} from "../../shared/hooks/useUserContext.ts";
import {sendRecording} from "../api/sendRecording.ts";


export function useMediaRecord () {

    const {token} = useUserContext()
    let chunks: Blob[] = []
    const recorder = useRef<MediaRecorder | null>(null)

    function createMediaRecoder (stream: MediaStream, dispose: () => Promise<void>) {
        const currentRecorder = new MediaRecorder(stream)

        currentRecorder.addEventListener('stop', () => {
            void dispose().catch((error) => {
                console.error('Could not close the recording audio context', error)
            })
        }, { once: true })

        recorder.current = currentRecorder
    }

    function startRecording () {
        const currentRecorder = recorder.current;
        if (currentRecorder == null) {
            return;
        }

        currentRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                chunks.push(event.data)
            }
        }

        currentRecorder.start();
    }

    function stopRecording (callId: string, shouldUpload: boolean) {
        const currentRecorder = recorder.current;
        if (currentRecorder == null || currentRecorder.state === "inactive") {
            return;
        }

        currentRecorder.onstop = () => {
            const recordedChunks = chunks
            chunks = []

            if (shouldUpload && token) {
                const audioBlob = new Blob(recordedChunks, {
                    type: currentRecorder.mimeType
                })
                try {
                    void sendRecording(callId, audioBlob, token)
                } catch (error) {

                }
            }
        }

        currentRecorder.stop()
    }



    return {createMediaRecoder, startRecording, stopRecording}
}
