import './HUD.css';

export default function HUD({
  problem,
  score,
  lives,
  level,
  themeName,
  accentColor,
  hudBg,
  hudText,
  paused,
  onTogglePause,
  problemsCleared,
  problemsToLevelUp,
}) {
  // lives is 0–6 (half-hearts). Display 3 heart slots, emptying right to left.
  const hearts = Array.from({ length: 3 }).map((_, i) => {
    const threshold = (3 - i) * 2; // 6, 4, 2
    let emoji, cls;
    if (lives >= threshold)          { emoji = '❤️'; cls = 'heart heart-full'; }
    else if (lives >= threshold - 1) { emoji = '💛'; cls = 'heart heart-half'; }
    else                             { emoji = '🖤'; cls = 'heart heart-dead'; }
    return <span key={i} className={cls}>{emoji}</span>;
  });

  // Progress dots: filled for completed problems, empty for remaining
  const dots = Array.from({ length: problemsToLevelUp }).map((_, i) => (
    <span
      key={i}
      className={`progress-dot ${i < problemsCleared ? 'progress-dot-done' : ''}`}
      style={i < problemsCleared ? { background: accentColor, boxShadow: `0 0 6px ${accentColor}` } : {}}
    />
  ));

  return (
    <div className="hud" style={{ background: hudBg, color: hudText }}>
      <div className="hud-lives">
        {hearts}
      </div>

      <div className="hud-center">
        <div className="hud-problem" style={{ color: accentColor }}>
          {problem}
        </div>
        <div className="hud-progress">
          {dots}
        </div>
      </div>

      <div className="hud-right">
        <div className="hud-top-right">
          <div className="hud-level" style={{ color: hudText }}>
            LVL {level}
          </div>
          <button
            className={`pause-btn ${paused ? 'pause-btn-paused' : ''}`}
            style={{ borderColor: accentColor, color: accentColor }}
            onClick={onTogglePause}
            title={paused ? 'Resume (P)' : 'Pause (P)'}
          >
            {paused ? '▶' : '⏸'}
          </button>
        </div>
        <div className="hud-score" style={{ color: accentColor }}>
          {score.toLocaleString()}
        </div>
      </div>
    </div>
  );
}
