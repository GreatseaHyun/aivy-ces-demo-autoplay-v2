import { useEffect, useState } from 'react';
import './header.css';

function useClock(): string {
  const [time, setTime] = useState('');
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      const p = (n: number) => String(n).padStart(2, '0');
      setTime(`${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);
  return time;
}

export function Header() {
  const time = useClock();

  return (
    <header className="header">
      <div className="header__left">
        <span className="header__wordmark">AIVY</span>
        <span className="header__chip">Aivy Echo AI Platform</span>
      </div>
      <div className="header__right">
        <span className="header__status">
          <span className="header__status-dot" />
          SYSTEM ONLINE
        </span>
        <span className="header__clock">{time}</span>
      </div>
    </header>
  );
}
