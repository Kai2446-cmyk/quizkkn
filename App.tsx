
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import confetti from 'canvas-confetti';
import { GameState } from './types';
import { LEVELS } from './constants';
import { 
  Trophy, Home, RotateCcw, ArrowRight, Play, CheckCircle2, 
  LayoutGrid, ChevronLeft, Star, 
  FastForward, HelpCircle, Volume2, VolumeX,
  Shapes, Image as ImageIcon, Target, Sparkles, Smile, Cloud
} from 'lucide-react';

interface BankLetter {
  id: string;
  char: string;
  used: boolean;
}

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>(GameState.HOME);
  const [currentLevelIdx, setCurrentLevelIdx] = useState(0);
  const [userInputs, setUserInputs] = useState<(BankLetter | null)[]>([]);
  const [bank, setBank] = useState<BankLetter[]>([]);
  const [levelAnswer, setLevelAnswer] = useState("");
  const [isWrong, setIsWrong] = useState(false);
  const [showSkipModal, setShowSkipModal] = useState(false);
  
  // Ref to store the initial state of the level (clues + bank)
  const initialLevelState = useRef<{ inputs: (BankLetter | null)[], bank: BankLetter[] } | null>(null);

  // Music State
  const [isMuted, setIsMuted] = useState(false);
  const [musicStarted, setMusicStarted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const currentLevel = LEVELS[currentLevelIdx];

  const initLevel = useCallback(() => {
    const rawAnswer = currentLevel.answer.toUpperCase();
    setLevelAnswer(rawAnswer);
    setIsWrong(false);
    setShowSkipModal(false);

    const lettersInAnswer = rawAnswer.replace(/\s/g, '').split('');
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const fillerCount = Math.max(0, 14 - lettersInAnswer.length);
    const fillers = Array.from({ length: fillerCount }, () => alphabet[Math.floor(Math.random() * alphabet.length)]);
    
    const tempBank = [...lettersInAnswer, ...fillers]
      .sort(() => Math.random() - 0.5)
      .map((char, index) => ({
        id: `letter-${index}-${char}`,
        char,
        used: false
      }));
    
    const initialInputs: (BankLetter | null)[] = new Array(rawAnswer.length).fill(null);
    const nonSpaceIndices: number[] = [];
    for (let i = 0; i < rawAnswer.length; i++) {
      if (rawAnswer[i] !== " ") nonSpaceIndices.push(i);
    }
    // Changed .slice(0, 2) to .slice(0, 1) to provide only 1 clue
    const clueIndices = nonSpaceIndices.sort(() => Math.random() - 0.5).slice(0, 1);

    clueIndices.forEach(idx => {
      const charToReveal = rawAnswer[idx];
      const bankItem = tempBank.find(item => item.char === charToReveal && !item.used);
      if (bankItem) {
        bankItem.used = true;
        initialInputs[idx] = bankItem;
      }
    });

    setUserInputs(initialInputs);
    setBank(tempBank);

    // Save initial state to restore it during 'Reset' (Ulangi)
    initialLevelState.current = {
      inputs: JSON.parse(JSON.stringify(initialInputs)),
      bank: JSON.parse(JSON.stringify(tempBank))
    };
  }, [currentLevel]);

  const startMusic = useCallback(() => {
    if (audioRef.current && audioRef.current.paused && !isMuted) {
      audioRef.current.play()
        .then(() => setMusicStarted(true))
        .catch(e => console.log("Music play blocked by browser."));
    }
  }, [isMuted]);

  useEffect(() => {
    const audio = new Audio("https://cdn.pixabay.com/audio/2024/05/23/audio_018a1a3848.mp3");
    audio.loop = true;
    audio.volume = 0.2;
    audioRef.current = audio;

    const handleInteraction = () => {
      startMusic();
    };

    window.addEventListener('click', handleInteraction);
    window.addEventListener('keydown', handleInteraction);
    window.addEventListener('touchstart', handleInteraction);
    
    return () => {
      audio.pause();
      audioRef.current = null;
      window.removeEventListener('click', handleInteraction);
      window.removeEventListener('keydown', handleInteraction);
      window.removeEventListener('touchstart', handleInteraction);
    };
  }, [startMusic]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.muted = isMuted;
      if (!isMuted && musicStarted) {
        audioRef.current.play().catch(() => {});
      }
    }
  }, [isMuted, musicStarted]);

  useEffect(() => {
    if (gameState === GameState.PLAYING) {
      initLevel();
    }
  }, [gameState, currentLevel, initLevel]);

  const checkAnswer = (inputs: (BankLetter | null)[]) => {
    const finalGuess = inputs.map((item, idx) => {
      if (levelAnswer[idx] === " ") return " ";
      return item?.char || "";
    }).join("");

    if (finalGuess === levelAnswer) {
      setGameState(GameState.SUCCESS);
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#FF69B4', '#87CEEB', '#FFD700', '#ADFF2F', '#FF4500']
      });
    } else {
      setIsWrong(true);
      setTimeout(() => setIsWrong(false), 800);
    }
  };

  const handleLetterClick = (letterObj: BankLetter) => {
    startMusic();
    if (letterObj.used || isWrong) return;

    const nextEmptyIdx = userInputs.findIndex((slot, idx) => slot === null && levelAnswer[idx] !== " ");
    if (nextEmptyIdx !== -1) {
      setBank(prev => prev.map(item => item.id === letterObj.id ? { ...item, used: true } : item));
      
      const newInputs = [...userInputs];
      newInputs[nextEmptyIdx] = letterObj;
      setUserInputs(newInputs);

      const isFull = newInputs.every((slot, idx) => levelAnswer[idx] === " " || slot !== null);
      if (isFull) {
        checkAnswer(newInputs);
      }
    }
  };

  const removeLetter = (idx: number) => {
    // Prevent removing clue letters (they are present in initialLevelState)
    const isClue = initialLevelState.current?.inputs[idx] !== null;
    if (isClue) return;

    const letterObj = userInputs[idx];
    if (letterObj) {
      setBank(prev => prev.map(item => item.id === letterObj.id ? { ...item, used: false } : item));
      const newInputs = [...userInputs];
      newInputs[idx] = null;
      setUserInputs(newInputs);
      setIsWrong(false);
    }
  };

  const resetInputs = () => {
    if (initialLevelState.current) {
      setUserInputs(JSON.parse(JSON.stringify(initialLevelState.current.inputs)));
      setBank(JSON.parse(JSON.stringify(initialLevelState.current.bank)));
      setIsWrong(false);
    }
  };

  const nextLevel = () => {
    if (currentLevelIdx < LEVELS.length - 1) {
      setCurrentLevelIdx(prev => prev + 1);
      setGameState(GameState.PLAYING);
    } else {
      setGameState(GameState.FINISHED);
    }
  };

  const selectLevel = (idx: number) => {
    setCurrentLevelIdx(idx);
    setGameState(GameState.PLAYING);
  };

  const resetGame = () => {
    setGameState(GameState.HOME);
  };

  const shakeAnimation = {
    x: [0, -10, 10, -10, 10, 0],
    transition: { duration: 0.4 }
  };

  const homeContainerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.1, delayChildren: 0.1 }
    }
  };

  const homeItemVariants: Variants = {
    hidden: { y: 20, opacity: 0, scale: 0.95 },
    visible: { y: 0, opacity: 1, scale: 1, transition: { type: 'spring' as const, damping: 20, stiffness: 100 } }
  };

  const letterVariants: Variants = {
    hidden: { opacity: 0, y: 50, scale: 0.2, rotate: -20 },
    visible: (i: number) => ({
      opacity: 1,
      y: 0,
      scale: 1,
      rotate: 0,
      transition: {
        type: "spring" as const,
        damping: 12,
        stiffness: 200,
        delay: i * 0.05
      }
    })
  };

  const floatingText: Variants = {
    animate: {
      y: [0, -6, 0],
      rotate: [-0.5, 0.5, -0.5],
      transition: {
        duration: 4,
        repeat: Infinity,
        ease: "easeInOut" as const
      }
    }
  };

  return (
    <div 
      className="h-screen w-full flex flex-col items-center justify-center p-4 relative overflow-hidden bg-white"
      onClick={startMusic}
    >
      {/* Background with animated liquid blobs */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <motion.div 
          animate={{ x: ['-20%', '20%', '-10%'], y: ['-10%', '10%', '20%'], scale: [1, 1.2, 0.9] }}
          transition={{ duration: 25, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-[15%] -left-[15%] w-[80%] h-[80%] bg-sky-200/40 rounded-full blur-[120px]" 
        />
        <motion.div 
          animate={{ x: ['10%', '-20%', '10%'], y: ['10%', '20%', '-10%'], scale: [1.1, 0.8, 1.2] }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -bottom-[10%] -right-[10%] w-[70%] h-[70%] bg-rose-200/30 rounded-full blur-[110px]" 
        />
        <motion.div 
          animate={{ x: ['-10%', '30%', '-20%'], y: ['30%', '-10%', '10%'], scale: [0.9, 1.3, 0.8] }}
          transition={{ duration: 30, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-[20%] left-[20%] w-[50%] h-[50%] bg-amber-100/30 rounded-full blur-[100px]" 
        />
        
        {/* Floating Icons for Aesthetic Decoration */}
        {[...Array(8)].map((_, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: Math.random() * 100 + "%", y: Math.random() * 100 + "%" }}
            animate={{ 
              y: ["0%", "-5%", "0%"],
              opacity: [0.05, 0.1, 0.05],
              rotate: [0, 360]
            }}
            transition={{ duration: 10 + Math.random() * 10, repeat: Infinity, ease: "easeInOut" }}
            className="absolute text-blue-400"
          >
            {i % 3 === 0 ? <Shapes size={40} /> : i % 3 === 1 ? <Cloud size={50} /> : <Smile size={45} />}
          </motion.div>
        ))}
      </div>
      
      {/* Music Toggle */}
      <motion.div className="fixed bottom-6 left-6 z-[100]" whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.9 }}>
        <button 
          onClick={(e) => { e.stopPropagation(); setIsMuted(!isMuted); startMusic(); }}
          className={`p-3 md:p-4 rounded-2xl shadow-xl border-4 transition-all flex items-center justify-center backdrop-blur-md
            ${isMuted ? 'bg-white/50 border-gray-100 text-gray-300' : 'bg-white/90 border-sky-50 text-sky-500 shadow-sky-100/30'}`}
        >
          <AnimatePresence mode="wait">
            {isMuted ? <VolumeX key="v1" size={24} /> : <Volume2 key="v2" size={24} />}
          </AnimatePresence>
        </button>
      </motion.div>

      <AnimatePresence mode="wait">
        {gameState === GameState.HOME && (
          <motion.div 
            key="home" 
            variants={homeContainerVariants}
            initial="hidden"
            animate="visible"
            exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
            className="flex flex-col items-center justify-center w-full max-w-xl z-10 py-4"
          >
            <motion.div variants={homeItemVariants} className="w-full flex flex-col items-center">
              <motion.div animate={{ y: [0, -10, 0] }} transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }} className="mb-4 md:mb-6 relative">
                <div className="absolute inset-0 bg-blue-500/10 blur-3xl rounded-full scale-150" />
                <div className="bg-white p-5 md:p-6 rounded-[2.5rem] shadow-[0_15px_40px_rgba(0,0,0,0.1)] border-4 border-white text-blue-500 relative z-10">
                  <ImageIcon size={56} strokeWidth={2} />
                  <motion.div animate={{ rotate: 360 }} transition={{ duration: 15, repeat: Infinity, ease: "linear" }} className="absolute -top-3 -right-3 bg-amber-400 p-2 rounded-xl border-4 border-white text-white shadow-lg">
                    <Target size={18} />
                  </motion.div>
                </div>
              </motion.div>

              <motion.div variants={floatingText} animate="animate" className="text-center mb-6 md:mb-8 select-none">
                <h1 className="flex flex-col items-center tracking-tight px-4">
                  <div className="flex gap-1.5 py-1">
                    {"TEBAK".split("").map((char, i) => (
                      <motion.span key={i} custom={i} variants={letterVariants} className="text-3xl md:text-5xl font-black text-blue-600 uppercase italic inline-block drop-shadow-sm">{char}</motion.span>
                    ))}
                  </div>
                  <div className="flex gap-1.5 -mt-1 md:-mt-2 py-2 md:py-3">
                    {"GAMBAR".split("").map((char, i) => (
                      <motion.span key={i} custom={i + 5} variants={letterVariants} className="text-5xl md:text-7xl lg:text-8xl font-black text-rose-500 uppercase inline-block drop-shadow-[0_4px_0_#be185d] md:drop-shadow-[0_6px_0_#be185d]">{char}</motion.span>
                    ))}
                  </div>
                </h1>
                <motion.div variants={homeItemVariants} className="mt-3 md:mt-5 flex justify-center">
                  <motion.div whileHover={{ scale: 1.1, rotate: 2 }} className="inline-block bg-[#fbbf24] px-8 md:px-10 py-2 md:py-3 rounded-full border-4 border-white shadow-xl cursor-pointer">
                    <span className="text-white font-black text-sm md:text-xl tracking-[0.25em]">17 PARUNG</span>
                  </motion.div>
                </motion.div>
              </motion.div>
            </motion.div>
            
            <motion.div variants={homeItemVariants} className="flex flex-col gap-8 w-full max-w-[240px] md:max-w-[280px]">
              <motion.button whileHover={{ scale: 1.05, y: -4 }} whileTap={{ scale: 0.95 }} onClick={() => { startMusic(); setCurrentLevelIdx(0); setGameState(GameState.PLAYING); }} className="group relative bg-rose-500 text-white text-xl md:text-2xl font-black py-4 md:py-5 rounded-[1.5rem] md:rounded-[2rem] shadow-[0_8px_0_0_#be185d] transition-all flex items-center justify-center gap-4 active:translate-y-1 active:shadow-none">
                <Play fill="white" size={28} /> <span>MAIN!</span>
              </motion.button>
              <motion.button whileHover={{ scale: 1.02, y: -2 }} whileTap={{ scale: 0.98 }} onClick={() => setGameState(GameState.LEVEL_SELECT)} className="bg-white text-blue-600 text-base md:text-lg font-bold py-3.5 md:py-4.5 rounded-[1.5rem] md:rounded-[2rem] border-4 border-sky-50 shadow-xl transition-all flex items-center justify-center gap-3 active:translate-y-1">
                <LayoutGrid size={22} /> DAFTAR LEVEL
              </motion.button>
            </motion.div>
            
            <motion.div variants={homeItemVariants} className="mt-8 md:mt-10 opacity-30 flex items-center gap-4">
               <div className="h-px w-8 md:w-12 bg-blue-300" />
               <p className="font-bold text-[8px] md:text-[9px] tracking-[0.4em] text-blue-400 uppercase">Tebak & Menang</p>
               <div className="h-px w-8 md:w-12 bg-blue-300" />
            </motion.div>
          </motion.div>
        )}

        {gameState === GameState.LEVEL_SELECT && (
          <motion.div key="ls" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className="w-full max-w-4xl bg-white/95 backdrop-blur-2xl rounded-[3rem] md:rounded-[4rem] p-6 md:p-10 z-10 border-4 border-white shadow-2xl mx-auto overflow-y-auto max-h-[90vh] scrollbar-hide">
            <div className="flex items-center justify-between mb-8">
              <button onClick={resetGame} className="p-4 bg-sky-50 text-sky-500 rounded-2xl md:rounded-3xl hover:bg-sky-500 hover:text-white transition-all"><ChevronLeft size={28} /></button>
              <h2 className="text-2xl md:text-4xl font-black text-gray-800 tracking-tight text-center flex-1">PILIH TANTANGAN</h2>
              <div className="w-12 md:w-16" />
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-3 md:gap-5 pb-4">
              {LEVELS.map((level, idx) => (
                <motion.button key={level.id} whileHover={{ scale: 1.08, rotate: 2 }} whileTap={{ scale: 0.92 }} onClick={() => selectLevel(idx)} className={`aspect-square rounded-[1.5rem] md:rounded-[2rem] flex items-center justify-center text-xl md:text-3xl font-black transition-all ${currentLevelIdx === idx ? 'bg-indigo-500 text-white shadow-[0_6px_0_0_#4338ca]' : 'bg-white text-gray-400 shadow-[0_6px_0_0_#f1f5f9] border-4 border-gray-50'}`}>
                  {level.id}
                </motion.button>
              ))}
            </div>
          </motion.div>
        )}

        {gameState === GameState.PLAYING && (
          <motion.div 
            key="playing" 
            initial={{ opacity: 0, y: 30 }} 
            animate={{ opacity: 1, y: 0 }} 
            exit={{ opacity: 0, y: -30 }}
            className="w-full max-w-5xl flex flex-col gap-4 md:gap-6 z-10 p-2 overflow-y-auto max-h-[95vh] scrollbar-hide"
          >
            {/* Playful Header Section */}
            <div className="flex justify-between items-center px-4 md:px-8">
              <motion.div whileHover={{ scale: 1.05 }} className="bg-gradient-to-r from-amber-400 to-orange-400 text-white font-black px-6 md:px-8 py-2 md:py-3 rounded-full text-base md:text-xl shadow-[0_5px_0_0_#d97706] border-2 border-white flex items-center gap-3">
                <Star size={20} fill="white" className="animate-pulse" />
                <span>LEVEL {currentLevel.id}</span>
              </motion.div>
              <div className="flex gap-3 md:gap-4">
                <motion.button whileHover={{ scale: 1.1, rotate: -5 }} whileTap={{ scale: 0.9 }} onClick={() => setGameState(GameState.LEVEL_SELECT)} className="p-3 md:p-4 bg-white text-blue-500 rounded-2xl shadow-xl border-4 border-blue-50 hover:bg-blue-50"><LayoutGrid size={24} /></motion.button>
                <motion.button whileHover={{ scale: 1.1, rotate: 5 }} whileTap={{ scale: 0.9 }} onClick={resetGame} className="p-3 md:p-4 bg-white text-rose-500 rounded-2xl shadow-xl border-4 border-rose-50 hover:bg-rose-50"><Home size={24} /></motion.button>
              </div>
            </div>
            
            {/* Aesthetics Game Board */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-10 items-stretch bg-white/70 backdrop-blur-xl p-6 md:p-10 rounded-[3rem] md:rounded-[4rem] border-4 border-white shadow-[0_30px_60px_-15px_rgba(0,0,0,0.1)] relative">
              
              {/* Left Side: Aesthetic Image Container */}
              <div className="lg:col-span-5 flex flex-col items-center justify-center">
                <motion.div 
                  initial={{ rotate: -2, scale: 0.9 }}
                  animate={{ rotate: 1, scale: 1 }}
                  transition={{ duration: 0.5, type: 'spring' }}
                  className="bg-white p-4 md:p-6 rounded-[2.5rem] border-[10px] md:border-[14px] border-white shadow-[0_15px_30px_rgba(0,0,0,0.1)] relative group"
                >
                  <div className="w-full aspect-square rounded-[1.5rem] md:rounded-[2rem] overflow-hidden bg-sky-50 border-4 border-sky-100 flex items-center justify-center relative shadow-inner">
                    <motion.img 
                      key={currentLevel.image}
                      src={currentLevel.image} 
                      alt="Guess this!" 
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" 
                    />
                    {/* Decorative Sparkles */}
                    <div className="absolute top-4 left-4 bg-white/80 p-2 rounded-xl backdrop-blur-sm shadow-sm"><Sparkles size={20} className="text-amber-500" /></div>
                    <div className="absolute bottom-4 right-4 bg-white/80 p-2 rounded-xl backdrop-blur-sm shadow-sm"><Target size={20} className="text-blue-500" /></div>
                  </div>
                  {/* Picture "Tape" Decoration */}
                  <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-24 md:w-32 h-8 md:h-10 bg-amber-400/30 backdrop-blur-sm rounded-lg rotate-1 border-2 border-amber-400/20 shadow-sm" />
                </motion.div>
              </div>

              {/* Right Side: Interactive Controls */}
              <div className="lg:col-span-7 flex flex-col gap-6 md:gap-8 justify-center">
                
                {/* Answer Area - Styled like a Speech Bubble / Cloud */}
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-6 md:p-10 rounded-[2.5rem] md:rounded-[3.5rem] border-4 border-white shadow-inner flex flex-col items-center justify-center relative min-h-[160px] md:min-h-[200px]">
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }} 
                    animate={{ opacity: 1, y: 0 }}
                    className="absolute -top-4 left-10 bg-indigo-600 text-white text-[10px] md:text-xs font-black px-4 md:px-6 py-1.5 md:py-2 rounded-full uppercase tracking-widest border-2 border-white shadow-lg"
                  >
                    SUSUN JAWABAN
                  </motion.div>

                  <motion.div animate={isWrong ? shakeAnimation : {}} className="flex flex-wrap justify-center gap-2 md:gap-4 max-w-full">
                    {userInputs.map((item, idx) => (
                      levelAnswer[idx] === " " ? (
                        <div key={idx} className="w-4 md:w-8" />
                      ) : (
                        <motion.button
                          key={idx}
                          whileHover={{ scale: 1.1, y: -2 }}
                          whileTap={{ scale: 0.9 }}
                          onClick={() => removeLetter(idx)}
                          className={`w-11 h-11 md:w-16 md:h-16 rounded-xl md:rounded-2xl flex items-center justify-center text-2xl md:text-4xl font-black transition-all border-b-[5px] md:border-b-8 relative overflow-hidden
                            ${isWrong 
                              ? 'bg-rose-500 text-white border-rose-700 shadow-none animate-shake' 
                              : item === null 
                                ? 'bg-white/60 text-transparent border-blue-100 shadow-sm' 
                                : 'bg-blue-600 text-white border-blue-800 shadow-lg'
                            }`}
                        >
                          {item?.char}
                          {/* Inner glow effect */}
                          <div className="absolute inset-0 bg-white/5 pointer-events-none" />
                        </motion.button>
                      )
                    ))}
                  </motion.div>
                </div>

                {/* Letter Bank - Colorful Candy Keyboard */}
                <div className="flex flex-wrap justify-center gap-2 md:gap-3 p-6 md:p-10 bg-white/40 rounded-[2.5rem] md:rounded-[3.5rem] border-2 border-white shadow-[0_8px_32px_rgba(0,0,0,0.05)]">
                  {bank.map((letterObj, i) => (
                    <motion.button
                      key={letterObj.id}
                      whileHover={!letterObj.used ? { scale: 1.15, y: -5, rotate: i % 2 === 0 ? 5 : -5 } : {}}
                      whileTap={{ scale: 0.9 }}
                      disabled={letterObj.used || isWrong}
                      onClick={() => handleLetterClick(letterObj)}
                      className={`w-11 h-11 md:w-15 md:h-15 rounded-xl md:rounded-2xl flex items-center justify-center text-lg md:text-2xl font-black transition-all border-b-[5px] md:border-b-6
                        ${letterObj.used 
                          ? 'opacity-0 scale-50 pointer-events-none' 
                          : 'bg-white text-blue-700 border-blue-100 shadow-[0_4px_10px_rgba(0,0,0,0.05)] hover:bg-sky-50 hover:text-sky-600 active:translate-y-1 active:border-b-0'
                        }`}
                    >
                      {letterObj.char}
                    </motion.button>
                  ))}
                </div>

                {/* Aesthetic Action Buttons */}
                <div className="grid grid-cols-2 gap-4 md:gap-6">
                  <motion.button 
                    whileHover={{ scale: 1.05, y: -4 }} 
                    whileTap={{ scale: 0.95 }}
                    onClick={resetInputs} 
                    className="flex items-center justify-center gap-3 text-white font-black py-4 md:py-6 rounded-2xl md:rounded-[2rem] bg-rose-500 shadow-[0_8px_0_0_#be185d] border-2 border-rose-400 hover:bg-rose-600 active:translate-y-2 active:shadow-none transition-all uppercase text-xs md:text-base tracking-widest"
                  >
                    <RotateCcw size={22} className="group-hover:rotate-180 transition-transform duration-500" /> 
                    ULANGI
                  </motion.button>
                  <motion.button 
                    whileHover={{ scale: 1.05, y: -4 }} 
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setShowSkipModal(true)} 
                    className="flex items-center justify-center gap-3 text-white font-black py-4 md:py-6 rounded-2xl md:rounded-[2rem] bg-blue-500 shadow-[0_8px_0_0_#1e3a8a] border-2 border-blue-400 hover:bg-blue-600 active:translate-y-2 active:shadow-none transition-all uppercase text-xs md:text-base tracking-widest"
                  >
                    <FastForward size={22} /> 
                    LEWATI
                  </motion.button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {gameState === GameState.SUCCESS && (
          <motion.div key="suc" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-indigo-900/60 backdrop-blur-2xl">
            <motion.div 
              initial={{ scale: 0.7, y: 100, rotate: -5 }} animate={{ scale: 1, y: 0, rotate: 0 }} 
              className="bg-white p-10 md:p-16 rounded-[4rem] md:rounded-[5rem] shadow-[0_50px_100px_-20px_rgba(30,58,138,0.5)] text-center max-w-lg w-full border-[12px] border-white relative overflow-hidden"
            >
              <div className="absolute top-0 inset-x-0 h-4 bg-gradient-to-r from-emerald-400 via-green-400 to-teal-400" />
              <motion.div animate={{ rotate: [0, 10, -10, 0], scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 1.5 }} className="mb-8 flex justify-center">
                <div className="bg-emerald-50 p-8 rounded-[3rem] border-4 border-emerald-400 shadow-xl shadow-emerald-100/50 relative">
                  <CheckCircle2 size={80} className="text-emerald-500" />
                  <motion.div animate={{ scale: [1, 1.5, 1], opacity: [1, 0, 1] }} transition={{ repeat: Infinity, duration: 2 }} className="absolute -top-2 -right-2 text-amber-400"><Sparkles size={32} /></motion.div>
                </div>
              </motion.div>
              <h2 className="text-4xl md:text-6xl font-black text-gray-800 mb-2 tracking-tighter italic uppercase">MANTAP!</h2>
              <p className="text-xl md:text-2xl text-emerald-600 font-bold mb-10">Jawaban Kamu Benar!! ✨</p>
              <div className="bg-gradient-to-br from-blue-50 to-white p-10 rounded-[3.5rem] mb-12 border-4 border-white shadow-inner relative">
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-blue-600 text-white text-[10px] font-black px-6 py-2 rounded-full uppercase tracking-[0.3em] border-2 border-white shadow-md">SOLUSI</div>
                <p className="text-4xl md:text-6xl font-black text-blue-600 drop-shadow-sm uppercase tracking-tight">{levelAnswer}</p>
              </div>
              <motion.button 
                whileHover={{ scale: 1.05, y: -5 }} whileTap={{ scale: 0.95 }}
                onClick={nextLevel} 
                className="w-full bg-gradient-to-r from-rose-500 to-pink-500 text-white font-black py-7 md:py-10 rounded-[2.5rem] md:rounded-[3rem] flex items-center justify-center gap-6 shadow-[0_15px_0_0_#be185d] active:translate-y-2 transition-all text-2xl md:text-4xl"
              >
                GAS NEXT! <ArrowRight size={48} strokeWidth={3} />
              </motion.button>
            </motion.div>
          </motion.div>
        )}

        {showSkipModal && (
          <motion.div key="skip" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-indigo-900/70 backdrop-blur-md">
            <motion.div initial={{ scale: 0.8, y: 50 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.8 }} className="bg-white p-12 rounded-[4rem] text-center max-w-sm w-full border-8 border-white shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-3 bg-amber-400" />
              <div className="mb-10 flex justify-center"><div className="bg-amber-50 p-10 rounded-[3.5rem] border-4 border-amber-400 text-amber-600 shadow-xl shadow-amber-100/50"><HelpCircle size={80} strokeWidth={2.5} /></div></div>
              <h2 className="text-3xl md:text-4xl font-black text-gray-800 mb-10 leading-tight tracking-tighter">Mau nyerah dulu?</h2>
              <div className="flex flex-col gap-5">
                <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={nextLevel} className="bg-blue-600 text-white font-black py-6 rounded-[2rem] shadow-[0_12px_0_0_#1e3a8a] active:translate-y-1 transition-all text-2xl">IYA, LEWATI</motion.button>
                <motion.button whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => setShowSkipModal(false)} className="bg-white text-rose-500 font-black py-4.5 rounded-[2rem] border-4 border-rose-50 hover:bg-rose-50 transition-all text-xl uppercase tracking-widest">COBA LAGI</motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}

        {gameState === GameState.FINISHED && (
          <motion.div key="fin" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="text-center bg-white p-16 md:p-24 rounded-[5rem] md:rounded-[7rem] shadow-[0_40px_120px_-30px_rgba(0,0,0,0.3)] border-b-[24px] border-amber-400 relative max-w-2xl border-8 border-white mx-auto overflow-hidden">
            <motion.div animate={{ y: [0, -20, 0], rotate: [5, -5, 5] }} transition={{ repeat: Infinity, duration: 4 }} className="bg-gradient-to-br from-amber-400 to-orange-500 p-12 md:p-16 rounded-[4rem] border-8 border-white inline-block mb-12 md:mb-20 shadow-2xl shadow-amber-200">
              <Trophy size={120} className="text-white" />
            </motion.div>
            <h1 className="text-5xl md:text-8xl font-black text-gray-800 mb-6 tracking-tighter uppercase italic">LEGENDA!</h1>
            <p className="text-xl md:text-3xl text-gray-500 mb-16 md:mb-24 font-medium leading-relaxed">Selamat! Kamu berhasil menaklukkan semua tantangan Tebak Gambar 17 Parung!</p>
            <motion.button 
              whileHover={{ scale: 1.05, y: -10 }} whileTap={{ scale: 0.95 }}
              onClick={resetGame} 
              className="w-full bg-blue-600 text-white font-black py-8 md:py-12 rounded-[4rem] shadow-[0_20px_0_0_#1e3a8a] active:translate-y-2 transition-all text-3xl md:text-5xl"
            >
              MAIN LAGI
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default App;
