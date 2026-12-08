import {useRef} from "react";
import {useUserContext} from "../../shared/hooks/useUserContext.ts";
import {sendRecording} from "../api/sendRecording.ts";


export function useMediaRecord () {

    const {token} = useUserContext()
    const recording = useRef<{
        chunks: Blob[],
        recorder: MediaRecorder
    } | null>(null)

    function createMediaRecoder (stream: MediaStream, dispose: () => Promise<void>) {
        const currentRecorder = new MediaRecorder(stream)

        currentRecorder.addEventListener('stop', () => {
            void dispose().catch((error) => {
                console.error('Could not close the recording audio context', error)
            })
        }, { once: true })

        recording.current.recorder = currentRecorder
    }

    function startRecording () {
        const currentRecorder = recording.current.recorder;
        if (currentRecorder == null) {
            return;
        }

        currentRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                recording.current.chunks.push(event.data)
            }
        }

        currentRecorder.start();
    }

    function stopRecording (callId: string, shouldUpload: boolean) {
        const currentRecorder = recording.current.recorder;
        if (currentRecorder == null || currentRecorder.state === "inactive") {
            return;
        }

        currentRecorder.onstop = () => {
            const recordedChunks = recording.current.chunks
            recording.current.chunks = []

            if (shouldUpload && token) {
                const audioBlob = new Blob(recordedChunks, {
                    type: currentRecorder.mimeType
                })

                void sendRecording(callId, audioBlob, token).catch((error) => {
                    console.error('Could not upload the recording', error)
                })
            }
        }

        currentRecorder.stop()
    }



    return {createMediaRecoder, startRecording, stopRecording}
}
