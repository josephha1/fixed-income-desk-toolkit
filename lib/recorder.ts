import { useCallback, useEffect, useRef, useState } from "react";

type Tape = { stream?: MediaStream; machine?: MediaRecorder };

/** Records the microphone into the memory of this tab. Nothing is sent or saved, and the next recording replaces the last one. */
export function useRecorder() {
  const [sound, setSound] = useState<string | null>(null); // the address of the finished recording
  const [refused, setRefused] = useState(false); // the browser or the visitor said no
  const tape = useRef<Tape | null>(null);

  const stop = useCallback(() => {
    if (tape.current?.machine?.state === "recording") tape.current.machine.stop(); // the sound arrives a moment later
    tape.current?.stream?.getTracks().forEach((track) => track.stop());
    tape.current = null;
  }, []);
  /** Stops, and throws the sound away. */
  const drop = useCallback(() => {
    if (tape.current?.machine) tape.current.machine.onstop = null;
    stop();
    setSound(null);
  }, [stop]);

  /** Asks for the microphone. Ends when the recording runs or was refused, or with false when `stop` came first. */
  const start = useCallback(async () => {
    drop();
    setRefused(false);
    const mine: Tape = tape.current = {};
    try { mine.stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { /* no microphone, or no permission */ }
    if (tape.current !== mine) { mine.stream?.getTracks().forEach((track) => track.stop()); return false; }
    if (!mine.stream) { setRefused(true); return true; }
    const pieces: Blob[] = [], machine = mine.machine = new MediaRecorder(mine.stream);
    machine.ondataavailable = (e) => pieces.push(e.data);
    machine.onstop = () => setSound(URL.createObjectURL(new Blob(pieces, { type: machine.mimeType })));
    machine.start();
    return true;
  }, [drop]);

  useEffect(() => drop, [drop]);
  useEffect(() => () => { if (sound) URL.revokeObjectURL(sound); }, [sound]);
  return { sound, refused, start, stop, drop };
}
