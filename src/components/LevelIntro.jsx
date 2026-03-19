import { useState, useEffect } from 'react';
import { THEMES } from '../config/themes.js';
import './LevelIntro.css';

export default function LevelIntro({ levelConfig, playerName, onDone }) {
  const [countdown, setCountdown] = useState(3);
  const theme = THEMES[levelConfig.theme];

  useEffect(() => {
    if (countdown <= 0) {
      onDone();
      return;
    }
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown, onDone]);

  return (
    <div
      className="level-intro"
      style={{ background: theme.background }}
    >
      <div className="level-intro-content">
        <div className="level-badge">LEVEL {levelConfig.level}</div>
        <div className="level-theme-name">{levelConfig.themeName}</div>

        <div className="enemy-showcase">
          {levelConfig.enemies.slice(0, 5).map((emoji, i) => (
            <span
              key={i}
              className="showcase-enemy"
              style={{
                animationDelay: `${i * 0.1}s`,
                background: theme.enemyBg,
                border: `3px solid ${theme.enemyBorder}`,
              }}
            >
              {emoji}
            </span>
          ))}
        </div>

        <div className="math-info" style={{ borderColor: theme.accentColor }}>
          <span>
            {levelConfig.mathType === 'addition' ? '➕ Addition' : '➖ Subtraction'}
          </span>
          <span>Numbers up to {levelConfig.maxNum}</span>
        </div>

        <div
          className="countdown"
          key={countdown}
          style={{ color: theme.accentColor }}
        >
          {countdown === 0 ? 'GO!' : countdown}
        </div>

        <div className="get-ready">
          {countdown > 0 ? `Get Ready, ${playerName}!` : `Blast 'em, ${playerName}! 🚀`}
        </div>
      </div>
    </div>
  );
}
