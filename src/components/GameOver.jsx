import './GameOver.css';

export default function GameOver({ score, highScore, onRestart }) {
  return (
    <div className="game-over">
      <div className="stars-bg">
        {Array.from({ length: 40 }).map((_, i) => (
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

      <div className="game-over-content">
        <div className="game-over-emoji">💥</div>
        <h1 className="game-over-title">GAME OVER</h1>
        <p className="game-over-subtitle">Better luck next time, space explorer!</p>

        <div className="scores">
          <div className="score-box">
            <div className="score-box-label">YOUR SCORE</div>
            <div className="score-box-value score-final">{score.toLocaleString()}</div>
          </div>
          <div className="score-box">
            <div className="score-box-label">BEST SCORE</div>
            <div className="score-box-value score-high">
              {Math.max(score, highScore).toLocaleString()}
            </div>
          </div>
        </div>

        <button className="restart-btn" onClick={onRestart}>
          🚀 PLAY AGAIN!
        </button>
      </div>
    </div>
  );
}
