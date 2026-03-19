import { useEffect, useState } from 'react';
import { THEMES } from '../config/themes.js';
import './LevelComplete.css';

const LEVEL_CHEERS = [
  (name) => `Out of this world, ${name}! 🚀`,
  (name) => `Making waves, ${name}! 🌊`,
  (name) => `Wild math skills, ${name}! 🌿`,
  (name) => `Sweet moves, ${name}! 🍭`,
  (name) => `Dino destroyer, ${name}! 🦕`,
  (name) => `Super ${name} saves the day! ⚡`,
];

export default function LevelComplete({ levelConfig, score, playerName, onContinue, isGameWin }) {
  const [showStars, setShowStars] = useState(false);
  const theme = THEMES[levelConfig.theme];
  const cheer = LEVEL_CHEERS[levelConfig.level - 1]?.(playerName) ?? `Great job, ${playerName}!`;

  useEffect(() => {
    const t = setTimeout(() => setShowStars(true), 300);
    return () => clearTimeout(t);
  }, []);

  return (
    <div className="level-complete" style={{ background: theme.background }}>
      <div className="level-complete-content">
        <div className="level-complete-title">
          {isGameWin ? '🏆 YOU WIN!' : '⭐ LEVEL UP! ⭐'}
        </div>

        <div className="level-complete-name" style={{ color: theme.accentColor }}>
          {isGameWin
            ? `You're a LEGEND, ${playerName}!! 🎉`
            : cheer}
        </div>

        <div className="level-complete-subtitle" style={{ color: 'rgba(255,255,255,0.7)' }}>
          {isGameWin
            ? 'You conquered all 6 levels!'
            : `Level ${levelConfig.level} Complete!`}
        </div>

        <div className={`stars-row ${showStars ? 'stars-visible' : ''}`}>
          <span className="big-star" style={{ animationDelay: '0s' }}>⭐</span>
          <span className="big-star" style={{ animationDelay: '0.2s' }}>⭐</span>
          <span className="big-star" style={{ animationDelay: '0.4s' }}>⭐</span>
        </div>

        <div className="score-display" style={{ borderColor: theme.accentColor, color: theme.accentColor }}>
          <div className="score-label">SCORE</div>
          <div className="score-value">{score.toLocaleString()}</div>
        </div>

        {!isGameWin && (
          <div className="next-level-preview">
            Ready for Level {levelConfig.level + 1}, {playerName}?
          </div>
        )}

        <button
          className="continue-btn"
          style={{
            background: `linear-gradient(135deg, ${theme.accentColor}, ${theme.enemyBorder})`,
            color: '#fff',
          }}
          onClick={onContinue}
        >
          {isGameWin ? '🎉 PLAY AGAIN!' : `▶ LET'S GO!`}
        </button>
      </div>
    </div>
  );
}
