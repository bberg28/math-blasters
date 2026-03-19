import { useEffect, useState } from 'react';
import { THEMES } from '../config/themes.js';
import './LevelComplete.css';

export default function LevelComplete({ levelConfig, score, onContinue, isGameWin }) {
  const [showStars, setShowStars] = useState(false);
  const theme = THEMES[levelConfig.theme];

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

        <div className="level-complete-subtitle" style={{ color: theme.accentColor }}>
          {isGameWin
            ? 'You beat all 6 levels! Amazing!'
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
            Next: Level {levelConfig.level + 1}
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
          {isGameWin ? '🎉 PLAY AGAIN!' : '▶ CONTINUE!'}
        </button>
      </div>
    </div>
  );
}
