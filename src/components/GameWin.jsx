import { useState } from 'react';
import './GameWin.css';

export default function GameWin({ score, highScore, playerName, onRestart }) {
  const [confettiItems] = useState(() =>
    Array.from({ length: 50 }).map((_, i) => ({
      id: i,
      x: Math.random() * 100,
      delay: Math.random() * 3,
      duration: 2 + Math.random() * 3,
      color: ['#ffd600', '#ff5252', '#69f0ae', '#40c4ff', '#ea80fc'][Math.floor(Math.random() * 5)],
      size: 8 + Math.random() * 12,
    }))
  );

  return (
    <div className="game-win">
      <div className="confetti-container">
        {confettiItems.map((item) => (
          <div
            key={item.id}
            className="confetti-piece"
            style={{
              left: `${item.x}%`,
              animationDelay: `${item.delay}s`,
              animationDuration: `${item.duration}s`,
              background: item.color,
              width: `${item.size}px`,
              height: `${item.size}px`,
            }}
          />
        ))}
      </div>

      <div className="win-content">
        <div className="win-trophy">🏆</div>
        <h1 className="win-title">YOU WIN!</h1>
        <p className="win-name">{playerName}!!</p>
        <p className="win-subtitle">You conquered all 6 levels!</p>
        <p className="win-message">{playerName} is a MATH BLASTER CHAMPION! 🎉</p>

        <div className="win-enemies">
          <span>👾</span><span>🐠</span><span>🐒</span>
          <span>🍭</span><span>🦕</span><span>🦹</span>
        </div>

        <div className="win-scores">
          <div className="win-score-box">
            <div className="win-score-label">FINAL SCORE</div>
            <div className="win-score-value">{score.toLocaleString()}</div>
          </div>
          <div className="win-score-box win-score-box-gold">
            <div className="win-score-label">HIGH SCORE</div>
            <div className="win-score-value">{Math.max(score, highScore).toLocaleString()}</div>
          </div>
        </div>

        <button className="win-btn" onClick={onRestart}>
          🚀 PLAY AGAIN!
        </button>
      </div>
    </div>
  );
}
