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

        if (recording.current === null) {
            return
        }
        recording.current.recorder = currentRecorder
    }

    function startRecording () {
        const currentRecording = recording.current
        if (currentRecording == null) {
            return;
        }

        currentRecording.recorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                currentRecording.chunks.push(event.data)
            }
        }

        currentRecording.recorder.start();
    }

    function stopRecording (callId: string, shouldUpload: boolean) {
        const currentRecording = recording.current;
        if (currentRecording == null || currentRecording.recorder.state === "inactive") {
            return;
        }

        currentRecording.recorder.onstop = () => {
            const recordedChunks = currentRecording.chunks
            currentRecording.chunks = []

            if (shouldUpload && token) {
                const audioBlob = new Blob(recordedChunks, {
                    type: currentRecording.recorder.mimeType
                })

                void sendRecording(callId, audioBlob, token).catch((error) => {
                    console.error('Could not upload the recording', error)
                })
            }
        }

        currentRecording.recorder.stop()
    }



    return {createMediaRecoder, startRecording, stopRecording}
}
