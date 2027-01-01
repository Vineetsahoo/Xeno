import { useEffect, useRef, useState } from 'react';
import HoldButton from '../ui/react-bits/HoldButton/HoldButton.tsx';

const NAMES = ['Priya', 'Rahul', 'Ananya', 'Vikram', 'Sanya', 'Arjun', 'Kavya', 'Dev', 'Meera', 'Rohan', 'Tara', 'Kiran'];
const ENDS = [4, 3, 2, 4, 3, 3, 4, 2, 3, 4, 2, 3];
const WORDS = ['Waiting', 'Sent', 'Delivered', 'Opened', 'Clicked'];

/** The send gesture from the app, wired to a pretend audience. */
export function HoldDemo() {
  const [stage, setStage] = useState<number[]>(() => NAMES.map(() => 0));
  const timers = useRef<number[]>([]);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => clear, []);
  const send = () => {
    clear();
    setStage(NAMES.map(() => 0));
    NAMES.forEach((_, i) => {
      for (let s = 1; s <= ENDS[i]!; s++) {
        timers.current.push(window.setTimeout(() => setStage((l) => l.map((v, j) => (j === i ? s : v))), s * 420 + i * 70 + (s > 2 ? i * 60 : 0)));
      }
    });
  };
  return (
    <div className="hold">
      <ul>{NAMES.map((n, i) => <li key={n} data-stage={stage[i]}><span>{n}</span><i>{WORDS[stage[i]!]}</i></li>)}</ul>
      <div className="row row--wrap">
        <HoldButton size="lg" radius={99} holdTime={1100} backgroundColor="#1b1e15" textColor="#f3f7ea" fillColor="#a8ff00" fillTextColor="#0b0e05" doneLabel="Sent" onHold={send}>Hold to send to 12</HoldButton>
        <p className="hint">Try it. Nothing leaves this page.</p>
      </div>
    </div>
  );
}
