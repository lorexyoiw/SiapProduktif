import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Flame, CheckCircle2, Circle, Trophy, Activity, Dumbbell, Quote, RefreshCw, LogOut, LogIn, Clock, Play, Pause, Square, Coffee } from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut, User } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';

type Exercise = { id: string; name: string; reps: string };

const WORKOUT_PROGRAM: Record<number, { title: string; desc: string; exercises: Exercise[] }> = {
  1: {
    title: 'Dada & Triceps',
    desc: 'Fokus melatih otot dada dan triceps untuk volume.',
    exercises: [
      { id: 'regular_pushups', name: 'Regular Push Ups', reps: '3 Set x 12 Repetisi' },
      { id: 'diamond_pushups', name: 'Diamond Push Ups', reps: '3 Set x 10 Repetisi' },
      { id: 'incline_pushups', name: 'Incline/Decline Push Ups', reps: '3 Set x 12 Repetisi' },
      { id: 'chair_dips', name: 'Chair Dips', reps: '3 Set x 15 Repetisi' },
    ]
  },
  2: {
    title: 'Punggung & Biceps',
    desc: 'Fokus menebalkan otot punggung dan membentuk biceps.',
    exercises: [
      { id: 'superman_holds', name: 'Superman Holds', reps: '3 Set x 30 Detik' },
      { id: 'door_rows', name: 'Doorway Rows / Towel Rows', reps: '3 Set x 15 Repetisi' },
      { id: 'bicep_curls', name: 'Bicep Curls (Tas/Botol Air)', reps: '3 Set x 15 Repetisi' },
      { id: 'reverse_snow_angels', name: 'Reverse Snow Angels', reps: '3 Set x 12 Repetisi' },
    ]
  },
  3: {
    title: 'Kaki & Otot Bawah',
    desc: 'Membangun fondasi bawah, meningkatkan hormon pertumbuhan alami.',
    exercises: [
      { id: 'squats', name: 'Bodyweight Squats', reps: '4 Set x 20 Repetisi' },
      { id: 'lunges', name: 'Forward Lunges', reps: '3 Set x 12 Repetisi per kaki' },
      { id: 'calf_raises', name: 'Calf Raises', reps: '4 Set x 20 Repetisi' },
      { id: 'glute_bridges', name: 'Glute Bridges', reps: '3 Set x 15 Repetisi' },
    ]
  },
  4: {
    title: 'Istirahat Aktif',
    desc: 'Beri waktu otot untuk pulih dan berkembang. Tetap bergerak ringan.',
    exercises: [
      { id: 'light_walking', name: 'Jalan Santai', reps: '15 Menit' },
      { id: 'stretching', name: 'Stretching Seluruh Tubuh', reps: '10 Menit' },
      { id: 'meditation', name: 'Meditasi Pernafasan', reps: '5 Menit' },
    ]
  },
  5: {
    title: 'Bahu & Perut Sixpack',
    desc: 'Melebarkan bahu dan memahat otot perut (core).',
    exercises: [
      { id: 'pike_pushups', name: 'Pike Push Ups', reps: '3 Set x 10 Repetisi' },
      { id: 'lateral_raises', name: 'Lateral Raises (Botol Air)', reps: '3 Set x 15 Repetisi' },
      { id: 'plank', name: 'Forearm Plank', reps: '3 Set x 1 Menit' },
      { id: 'bicycle_crunches', name: 'Bicycle Crunches', reps: '3 Set x 20 Repetisi' },
      { id: 'leg_raises', name: 'Lying Leg Raises', reps: '3 Set x 15 Repetisi' },
    ]
  },
  6: {
    title: 'Full Body & Ketahanan',
    desc: 'Melatih cardio dan ketahanan otot, membakar sisa lemak.',
    exercises: [
      { id: 'burpees', name: 'Burpees', reps: '3 Set x 10 Repetisi' },
      { id: 'mountain_climbers', name: 'Mountain Climbers', reps: '3 Set x 30 Detik' },
      { id: 'jumping_jacks', name: 'Jumping Jacks', reps: '3 Set x 45 Detik' },
      { id: 'high_knees', name: 'High Knees', reps: '3 Set x 30 Detik' },
    ]
  },
  0: {
    title: 'Istirahat Total',
    desc: 'Pemulihan penuh untuk pembentukan otot maksimal secara alami.',
    exercises: [
      { id: 'drink_water', name: 'Minum Air Putih Cukup', reps: 'Min. 2-3 Liter Hari Ini' },
      { id: 'sleep_well', name: 'Tidur Berkualitas', reps: 'Target 7-8 Jam Malam Ini' },
    ]
  }
};

const QUOTES = [
  "Disiplin adalah jembatan antara tujuan dan pencapaian.",
  "Rasa sakit yang kamu rasakan hari ini adalah kekuatan yang kamu rasakan besok.",
  "Jangan berhenti ketika kamu lelah, berhentilah ketika kamu selesai.",
  "Masa depanmu diciptakan oleh apa yang kamu lakukan hari ini, bukan besok.",
  "Perubahan kecil setiap hari menghasilkan hasil yang besar."
];

function getTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [dataLoaded, setDataLoaded] = useState(false);
  
  const [streak, setStreak] = useState(0);
  const [lastCheckedPMO, setLastCheckedPMO] = useState('');
  const [workoutProgress, setWorkoutProgress] = useState<Record<string, boolean>>({});
  const [workoutDate, setWorkoutDate] = useState('');

  const [quote] = useState(() => QUOTES[Math.floor(Math.random() * QUOTES.length)]);

  const [pomodoroMode, setPomodoroMode] = useState<'focus' | 'break'>('focus');
  const [pomodoroTime, setPomodoroTime] = useState(25 * 60);
  const [isPomodoroActive, setIsPomodoroActive] = useState(false);

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isPomodoroActive && pomodoroTime > 0) {
      interval = setInterval(() => {
        setPomodoroTime((time) => time - 1);
      }, 1000);
    } else if (isPomodoroActive && pomodoroTime === 0) {
      const nextMode = pomodoroMode === 'focus' ? 'break' : 'focus';
      setPomodoroMode(nextMode);
      setPomodoroTime(nextMode === 'focus' ? 25 * 60 : 5 * 60);
      setIsPomodoroActive(false); 
      // Sound logic can be added later if needed
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPomodoroActive, pomodoroTime, pomodoroMode]);

  const togglePomodoro = () => setIsPomodoroActive(!isPomodoroActive);
  
  const resetPomodoro = () => {
    setIsPomodoroActive(false);
    setPomodoroTime(pomodoroMode === 'focus' ? 25 * 60 : 5 * 60);
  };

  const switchPomodoroMode = (mode: 'focus' | 'break') => {
    setPomodoroMode(mode);
    setPomodoroTime(mode === 'focus' ? 25 * 60 : 5 * 60);
    setIsPomodoroActive(false);
  };

  const formatPomodoroTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoaded(true);
      if (!currentUser) {
        setDataLoaded(false); // Reset data loaded if signed out
      }
    }, (error) => {
      console.error("Auth Error:", error);
      setAuthLoaded(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    
    // Subscribe to the user's document
    const userDocRef = doc(db, 'users', user.uid);
    const unsubscribe = onSnapshot(userDocRef, (docSnapshot) => {
      const today = getTodayStr();

      if (docSnapshot.exists()) {
        const data = docSnapshot.data();
        
        let currentStreak = data.streak || 0;
        let lastChecked = data.lastCheckedPMO || '';
        let currentWorkoutProgress = data.workoutProgress || {};
        let currentWorkoutDate = data.workoutDate || '';

        // Handle daily reset logic for workout
        if (currentWorkoutDate !== today) {
           currentWorkoutProgress = {};
           currentWorkoutDate = today;
           // If it's a new day, we might want to update firestore to reflect reset,
           // but to avoid infinite loops, let's just hold it locally until they interact,
           // or we can update it immediately:
           saveToFirestore(currentStreak, lastChecked, currentWorkoutDate, currentWorkoutProgress);
        }

        // Handle streak reset logic
        if (lastChecked) {
          const lastCheck = new Date(lastChecked);
          const currentDate = new Date(today);
          const diffTime = Math.abs(currentDate.getTime() - lastCheck.getTime());
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
          
          if (diffDays > 1) {
            currentStreak = 0;
            // Optionally update firestore with lost streak
            saveToFirestore(currentStreak, lastChecked, currentWorkoutDate, currentWorkoutProgress);
          }
        }

        setStreak(currentStreak);
        setLastCheckedPMO(lastChecked);
        setWorkoutProgress(currentWorkoutProgress);
        setWorkoutDate(currentWorkoutDate);
        setDataLoaded(true);
      } else {
        // First time user, create document
        const initialData = {
          streak: 0,
          lastCheckedPMO: '',
          workoutDate: today,
          workoutProgress: {}
        };
        saveToFirestore(initialData.streak, initialData.lastCheckedPMO, initialData.workoutDate, initialData.workoutProgress)
          .then(() => {
            setStreak(initialData.streak);
            setLastCheckedPMO(initialData.lastCheckedPMO);
            setWorkoutDate(initialData.workoutDate);
            setWorkoutProgress(initialData.workoutProgress);
            setDataLoaded(true);
          });
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
    });

    return () => unsubscribe();
  }, [user]);

  const saveToFirestore = async (newStreak: number, newLastChecked: string, newWorkoutDate: string, newWorkoutProgress: Record<string, boolean>) => {
    if (!user) return;
    try {
      await setDoc(doc(db, 'users', user.uid), {
        streak: newStreak,
        lastCheckedPMO: newLastChecked,
        workoutDate: newWorkoutDate,
        workoutProgress: newWorkoutProgress,
        updatedAt: serverTimestamp()
      }, { merge: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  const signIn = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Sign in error", error);
    }
  };

  const handlePMOCheckIn = () => {
    const today = getTodayStr();
    if (lastCheckedPMO === today) return;

    const newStreak = streak + 1;
    setStreak(newStreak);
    setLastCheckedPMO(today);
    saveToFirestore(newStreak, today, workoutDate, workoutProgress);
  };

  const handlePMOReset = () => {
    if (confirm('Apakah kamu yakin ingin mereset streak? Terus berjuang!')) {
      setStreak(0);
      setLastCheckedPMO('');
      saveToFirestore(0, '', workoutDate, workoutProgress);
    }
  };

  const toggleWorkout = (id: string) => {
    const newProgress = { ...workoutProgress, [id]: !workoutProgress[id] };
    setWorkoutProgress(newProgress);
    saveToFirestore(streak, lastCheckedPMO, workoutDate, newProgress);
  };

  if (!authLoaded) return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50">
      <div className="animate-spin text-brand-500">
         <RefreshCw className="w-8 h-8" />
      </div>
    </div>
  );

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50 p-6 selection:bg-brand-200">
        <div className="bg-white p-10 rounded-3xl shadow-sm border border-stone-200 max-w-sm w-full text-center space-y-6">
          <Activity className="w-16 h-16 text-brand-600 mx-auto" />
          <div>
            <h1 className="text-3xl font-display font-bold text-stone-900 tracking-tight">SiapProduktif</h1>
            <p className="text-stone-500 mt-2">Disiplin hari ini, sukses esok hari.</p>
          </div>
          <button
            onClick={signIn}
            className="w-full py-4 px-6 rounded-xl font-semibold text-lg transition-all duration-200 bg-brand-600 hover:bg-brand-700 text-white shadow-lg flex items-center justify-center gap-2"
          >
            <LogIn className="w-6 h-6" />
            Masuk dengan Google
          </button>
        </div>
      </div>
    );
  }

  if (!dataLoaded) return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50">
      <div className="animate-spin text-brand-500">
         <RefreshCw className="w-8 h-8" />
      </div>
    </div>
  );

  const today = getTodayStr();
  const hasCheckedPMO = lastCheckedPMO === today;
  
  const todayDay = new Date().getDay();
  const todayWorkout = WORKOUT_PROGRAM[todayDay];
  const WORKOUT_EXERCISES = todayWorkout.exercises;

  const completedWorkoutCount = Object.values(workoutProgress).filter(Boolean).length;
  const isWorkoutComplete = completedWorkoutCount === WORKOUT_EXERCISES.length;

  return (
    <div className="min-h-screen pb-20 font-sans selection:bg-brand-200">
      {/* Header */}
      <header className="pt-12 pb-8 px-6 bg-white border-b border-stone-200 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-display font-bold text-stone-900 tracking-tight flex items-center gap-2">
              <Activity className="w-8 h-8 text-brand-600" />
              SiapProduktif
            </h1>
            <p className="text-stone-500 mt-1">Halo, {user.displayName?.split(' ')[0]}! Disiplin hari ini, sukses esok hari.</p>
          </div>
          <button 
            onClick={() => signOut(auth)}
            className="p-2 text-stone-400 hover:text-red-600 transition-colors bg-stone-50 rounded-full"
            title="Keluar"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-8 space-y-10">
        {/* Quote Section */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-brand-50 p-6 rounded-2xl border border-brand-100 flex items-start gap-4"
        >
          <Quote className="w-6 h-6 text-brand-400 shrink-0 mt-1" />
          <p className="text-brand-900 font-medium text-lg leading-relaxed">{quote}</p>
        </motion.div>

        {/* Pomodoro Timer */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className={`p-6 rounded-3xl shadow-sm border transition-colors duration-500 ${
            pomodoroMode === 'focus' ? 'bg-red-50 border-red-100' : 'bg-emerald-50 border-emerald-100'
          }`}
        >
          <div className="flex flex-col items-center">
            <div className="flex items-center gap-2 mb-6">
              <Clock className={`w-6 h-6 ${pomodoroMode === 'focus' ? 'text-red-500' : 'text-emerald-500'}`} />
              <h2 className={`text-xl font-display font-bold ${pomodoroMode === 'focus' ? 'text-red-900' : 'text-emerald-900'}`}>Pomodoro Timer</h2>
            </div>
            
            <div className="flex bg-white/60 p-1 rounded-full mb-8 backdrop-blur-sm border border-white/40 shadow-sm">
              <button
                onClick={() => switchPomodoroMode('focus')}
                className={`px-6 py-2 rounded-full font-medium transition-all ${
                  pomodoroMode === 'focus' 
                    ? 'bg-red-500 text-white shadow-md' 
                    : 'text-stone-600 hover:bg-white/80'
                }`}
              >
                Fokus
              </button>
              <button
                onClick={() => switchPomodoroMode('break')}
                className={`px-6 py-2 rounded-full font-medium transition-all ${
                  pomodoroMode === 'break' 
                    ? 'bg-emerald-500 text-white shadow-md' 
                    : 'text-stone-600 hover:bg-white/80'
                }`}
              >
                Istirahat
              </button>
            </div>

            <div className={`text-7xl md:text-8xl font-display font-bold mb-8 tracking-tighter ${
              pomodoroMode === 'focus' ? 'text-red-600' : 'text-emerald-600'
            }`}>
              {formatPomodoroTime(pomodoroTime)}
            </div>

            <div className="flex items-center gap-4">
              <button
                onClick={togglePomodoro}
                className={`p-4 rounded-2xl shadow-lg transition-transform hover:-translate-y-1 ${
                  pomodoroMode === 'focus'
                    ? 'bg-red-500 text-white hover:bg-red-600'
                    : 'bg-emerald-500 text-white hover:bg-emerald-600'
                }`}
              >
                {isPomodoroActive ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current" />}
              </button>
              <button
                onClick={resetPomodoro}
                className={`p-4 rounded-2xl bg-white shadow-sm border hover:bg-stone-50 transition-colors ${
                  pomodoroMode === 'focus' ? 'text-red-500 border-red-100' : 'text-emerald-500 border-emerald-100'
                }`}
              >
                <Square className="w-8 h-8 fill-current" />
              </button>
            </div>
          </div>
        </motion.section>

        {/* PMO Tracker */}
        <motion.section 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white p-6 rounded-3xl shadow-sm border border-stone-200"
        >
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-display font-bold flex items-center gap-2">
                <Flame className="w-6 h-6 text-orange-500" />
                No PMO Tracker
              </h2>
              <p className="text-stone-500 text-sm mt-1">Lacak kemenangan harianmu melawan kebiasaan buruk.</p>
            </div>
            <button 
              onClick={handlePMOReset}
              className="p-2 text-stone-400 hover:text-stone-600 transition-colors"
              title="Reset Streak"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6 bg-stone-50 p-6 rounded-2xl">
            <div className="flex-1 flex flex-col items-center justify-center bg-white w-full py-8 rounded-xl shadow-sm border border-stone-100">
              <span className="text-6xl font-display font-bold tracking-tighter text-brand-600">
                {streak}
              </span>
              <span className="text-stone-500 font-medium mt-2">Hari Beruntun</span>
            </div>
            <div className="flex-1 w-full space-y-4">
              <button
                onClick={handlePMOCheckIn}
                disabled={hasCheckedPMO}
                className={`w-full py-4 px-6 rounded-xl font-semibold text-lg transition-all duration-200 flex items-center justify-center gap-2 ${
                  hasCheckedPMO 
                    ? 'bg-stone-200 text-stone-500 cursor-not-allowed' 
                    : 'bg-brand-600 hover:bg-brand-700 text-white shadow-lg hover:shadow-xl hover:-translate-y-0.5'
                }`}
              >
                {hasCheckedPMO ? (
                  <>
                    <CheckCircle2 className="w-6 h-6" />
                    Selesai Hari Ini
                  </>
                ) : (
                  <>
                    <Trophy className="w-6 h-6" />
                    Check-in Hari Ini
                  </>
                )}
              </button>
              {hasCheckedPMO && (
                <p className="text-center text-sm font-medium text-emerald-600">
                  Kerja bagus! Pertahankan momentummu.
                </p>
              )}
            </div>
          </div>
        </motion.section>

        {/* Workout Tracker */}
        <motion.section 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white p-6 rounded-3xl shadow-sm border border-stone-200"
        >
          <div className="mb-6">
            <div className="flex justify-between items-end mb-2">
              <div>
                <h2 className="text-xl font-display font-bold flex items-center gap-2">
                  <Dumbbell className="w-6 h-6 text-stone-800" />
                  {todayWorkout.title}
                </h2>
                <p className="text-stone-500 text-sm mt-1">{todayWorkout.desc}</p>
              </div>
              <span className="text-brand-600 font-semibold bg-brand-50 px-3 py-1 rounded-full text-sm">
                {completedWorkoutCount} / {WORKOUT_EXERCISES.length}
              </span>
            </div>
            
            {todayDay !== 0 && todayDay !== 4 && (
              <div className="mt-4 p-4 bg-orange-50 rounded-2xl border border-orange-100 flex gap-3 text-orange-900">
                <Flame className="w-5 h-5 text-orange-500 shrink-0" />
                <div className="text-sm">
                  <span className="font-semibold block mb-1">🔥 Jangan lupa Pemanasan (5-10 mnt):</span>
                  Lakukan peregangan dinamis seperti arm circles, torso twists, leg swings, dan jumping jacks ringan untuk menghindari cedera sendi.
                </div>
              </div>
            )}

            {/* Progress Bar */}
            <div className="h-2 w-full bg-stone-100 rounded-full mt-4 overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${(completedWorkoutCount / WORKOUT_EXERCISES.length) * 100}%` }}
                className="h-full bg-brand-500"
                transition={{ duration: 0.5, ease: "easeOut" }}
              />
            </div>
          </div>

          <div className="space-y-3">
            {WORKOUT_EXERCISES.map((exercise) => {
              const isCompleted = workoutProgress[exercise.id] || false;
              return (
                <button
                  key={exercise.id}
                  onClick={() => toggleWorkout(exercise.id)}
                  className={`w-full text-left flex items-center gap-4 p-4 rounded-2xl transition-all border ${
                    isCompleted 
                      ? 'bg-stone-50 border-stone-200 opacity-75' 
                      : 'bg-white border-stone-200 hover:border-brand-300 hover:shadow-sm'
                  }`}
                >
                  <div className={`shrink-0 transition-colors ${isCompleted ? 'text-brand-500' : 'text-stone-300'}`}>
                    {isCompleted ? <CheckCircle2 className="w-6 h-6" /> : <Circle className="w-6 h-6" />}
                  </div>
                  <div className="flex-1">
                    <h3 className={`font-medium ${isCompleted ? 'line-through text-stone-500' : 'text-stone-900'}`}>
                      {exercise.name}
                    </h3>
                    <p className="text-sm text-stone-500">{exercise.reps}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <AnimatePresence>
            {isWorkoutComplete && (
              <motion.div 
                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                animate={{ opacity: 1, height: 'auto', marginTop: 24 }}
                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                className="overflow-hidden space-y-4"
              >
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl flex items-center gap-3 font-medium">
                  <Trophy className="w-6 h-6 text-emerald-500 shrink-0" />
                  Luar biasa! Kamu telah menyelesaikan latihan hari ini!
                </div>

                {todayDay !== 0 && todayDay !== 4 && (
                  <div className="bg-blue-50 border border-blue-200 text-blue-900 p-4 rounded-xl flex items-start gap-3">
                    <Activity className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <span className="font-semibold block mb-1">🧊 Waktunya Pendinginan (5 mnt):</span>
                      Lakukan peregangan statis seperti child's pose, cobra stretch, dan sentuh ujung jari kaki perlahan sambil mengatur tarikan napas panjang untuk pemulihan otot.
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

        </motion.section>
      </main>
    </div>
  );
}
