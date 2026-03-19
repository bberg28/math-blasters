import { useState } from 'react';
import './StartScreen.css';

export default function StartScreen({ onStart }) {
  const [name, setName] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed) onStart(trimmed);
  };

  return (
    <div className="start-screen">
      <div className="stars-bg">
        {Array.from({ length: 60 }).map((_, i) => (
          <div
            key={i}
            className="star"
            style={{
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animationDelay: `${Math.random() * 3}s`,
              width: `${Math.random() * 3 + 1}px`,
              height: `${Math.random() * 3 + 1}px`,
            }}
          />
        ))}
      </div>

      <div className="start-content">
        <div className="title-rocket">🚀</div>
        <h1 className="game-title">MATH BLASTERS</h1>
        <div className="title-subtitle">The Galactic Math Adventure!</div>

        <div className="enemy-preview">
          <span>👾</span>
          <span>🐠</span>
          <span>🐒</span>
          <span>🍭</span>
          <span>🦕</span>
          <span>🦹</span>
        </div>

        <form className="name-form" onSubmit={handleSubmit}>
          <label className="name-label">Who's blasting today? 🌟</label>
          <input
            className="name-input"
            type="text"
            placeholder="Enter your name..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={20}
            autoFocus
          />
        </form>

        <div className="instructions">
          <h2>How to Play</h2>
          <div className="instruction-grid">
            <div className="instruction-item">
              <span className="inst-icon">⬅️➡️</span>
              <span>Arrow keys to aim</span>
            </div>
            <div className="instruction-item">
              <span className="inst-icon">SPACE</span>
              <span>Spacebar to blast!</span>
            </div>
            <div className="instruction-item">
              <span className="inst-icon">🎯</span>
              <span>Shoot the correct answer</span>
            </div>
            <div className="instruction-item">
              <span className="inst-icon">❤️</span>
              <span>You have 3 lives</span>
            </div>
          </div>
        </div>

        <button
          className="start-btn"
          onClick={handleSubmit}
          disabled={!name.trim()}
        >
          🚀 LET'S BLAST!
        </button>
      </div>
    </div>
  );
}
