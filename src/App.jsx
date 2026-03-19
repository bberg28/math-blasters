import { useState, useCallback } from 'react';
import StartScreen from './components/StartScreen.jsx';
import LevelIntro from './components/LevelIntro.jsx';
import GameCanvas from './components/GameCanvas.jsx';
import LevelComplete from './components/LevelComplete.jsx';
import GameOver from './components/GameOver.jsx';
import GameWin from './components/GameWin.jsx';
import { LEVELS } from './config/levels.js';
import { playLevelUp, playGameOver } from './utils/sounds.js';
import './App.css';

// Game screens
const SCREEN = {
  START: 'start',
  LEVEL_INTRO: 'level_intro',
  PLAYING: 'playing',
  LEVEL_COMPLETE: 'level_complete',
  GAME_OVER: 'game_over',
  GAME_WIN: 'game_win',
};

const STARTING_LIVES = 6; // 6 half-hearts = 3 full hearts displayed

export default function App() {
  const [screen, setScreen] = useState(SCREEN.START);
  const [playerName, setPlayerName] = useState('');
  const [levelIndex, setLevelIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(STARTING_LIVES);
  const [problemsCleared, setProblemsCleared] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    try { return parseInt(localStorage.getItem('mathBlastersHighScore') || '0', 10); }
    catch { return 0; }
  });

  // Used to force GameCanvas remount when a new problem starts
  const [gameKey, setGameKey] = useState(0);

  const levelConfig = LEVELS[levelIndex];

  // ── Save high score ──────────────────────────────────────────────────────────
  const saveHighScore = useCallback((s) => {
    if (s > highScore) {
      setHighScore(s);
      try { localStorage.setItem('mathBlastersHighScore', String(s)); } catch {}
    }
  }, [highScore]);

  // ── Handlers ─────────────────────────────────────────────────────────────────
  const handleStart = useCallback((name) => {
    setPlayerName(name);
    setLevelIndex(0);
    setScore(0);
    setLives(STARTING_LIVES);
    setProblemsCleared(0);
    setGameKey((k) => k + 1);
    setScreen(SCREEN.LEVEL_INTRO);
  }, []);

  const handleLevelIntroComplete = useCallback(() => {
    setScreen(SCREEN.PLAYING);
  }, []);

  const handleScoreChange = useCallback((newScore) => {
    setScore(newScore);
  }, []);

  const handleLivesChange = useCallback((newLives) => {
    setLives(newLives);
    if (newLives <= 0) {
      // Game over
      playGameOver();
      setScreen(SCREEN.GAME_OVER);
      saveHighScore(score);
    }
  }, [score, saveHighScore]);

  const handleProblemSolved = useCallback(() => {
    const nextProblems = problemsCleared + 1;
    setProblemsCleared(nextProblems);

    if (nextProblems >= levelConfig.problemsToLevelUp) {
      // Level complete!
      const bonusScore = score + 200;
      setScore(bonusScore);
      saveHighScore(bonusScore);
      setProblemsCleared(0);

      if (levelIndex >= LEVELS.length - 1) {
        // Game won!
        playLevelUp();
        setScreen(SCREEN.GAME_WIN);
      } else {
        playLevelUp();
        setScreen(SCREEN.LEVEL_COMPLETE);
      }
    } else {
      // New problem — remount GameCanvas with new key
      setGameKey((k) => k + 1);
    }
  }, [problemsCleared, levelConfig, score, levelIndex, saveHighScore]);

  const handleEnemyReachBottom = useCallback(() => {
    setLives((prev) => {
      const newLives = prev - 2; // lose a full heart when enemies reach bottom
      if (newLives <= 0) {
        playGameOver();
        setScreen(SCREEN.GAME_OVER);
        saveHighScore(score);
      }
      return Math.max(0, newLives);
    });
  }, [score, saveHighScore]);

  const handleLevelContinue = useCallback(() => {
    const nextIdx = levelIndex + 1;
    setLevelIndex(nextIdx);
    setLives(STARTING_LIVES); // restore full health at start of each new level
    setGameKey((k) => k + 1);
    setScreen(SCREEN.LEVEL_INTRO);
  }, [levelIndex]);

  const handleRestart = useCallback(() => {
    setLevelIndex(0);
    setScore(0);
    setLives(STARTING_LIVES);
    setProblemsCleared(0);
    setGameKey((k) => k + 1);
    setScreen(SCREEN.START);
  }, []);

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="app">
      {screen === SCREEN.START && (
        <StartScreen onStart={handleStart} />
      )}

      {screen === SCREEN.LEVEL_INTRO && (
        <LevelIntro
          levelConfig={levelConfig}
          playerName={playerName}
          onDone={handleLevelIntroComplete}
        />
      )}

      {screen === SCREEN.PLAYING && (
        <GameCanvas
          key={gameKey}
          levelConfig={levelConfig}
          score={score}
          lives={lives}
          playerName={playerName}
          problemsCleared={problemsCleared}
          onScoreChange={handleScoreChange}
          onLivesChange={handleLivesChange}
          onProblemSolved={handleProblemSolved}
          onEnemyReachBottom={handleEnemyReachBottom}
          running={true}
        />
      )}

      {screen === SCREEN.LEVEL_COMPLETE && (
        <LevelComplete
          levelConfig={levelConfig}
          score={score}
          playerName={playerName}
          onContinue={handleLevelContinue}
          isGameWin={false}
        />
      )}

      {screen === SCREEN.GAME_OVER && (
        <GameOver
          score={score}
          highScore={highScore}
          playerName={playerName}
          onRestart={handleRestart}
        />
      )}

      {screen === SCREEN.GAME_WIN && (
        <GameWin
          score={score}
          highScore={highScore}
          playerName={playerName}
          onRestart={handleRestart}
        />
      )}
    </div>
  );
}
