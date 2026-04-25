import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, collection, addDoc, onSnapshot, 
  doc, updateDoc, setDoc, query, getDoc, deleteDoc
} from 'firebase/firestore';
import { 
  getAuth, signInAnonymously, onAuthStateChanged, signInWithCustomToken,
  signInWithEmailAndPassword, signOut
} from 'firebase/auth';
import { 
  Camera, Users, Heart, GraduationCap, Calendar as CalendarIcon, 
  CheckCircle2, AlertCircle, CreditCard, ChevronLeft,
  ChevronRight, Clock, Info, Landmark, Smartphone, QrCode, User,
  Phone, Mail, Receipt, LayoutDashboard, LogOut, Save, Trash2, Edit3, Settings, Package as PackageIcon
} from 'lucide-react';

// --- Konfigurasi Firebase ---
// Untuk pratinjau ini, kita menggunakan kredensial lingkungan otomatis (__firebase_config).
// JANGAN LUPA: Saat memindahkan kode ini ke GitHub/Vercel untuk di-online-kan, 
// ganti baris ini dengan objek konfigurasi asli dari Firebase Console Anda.
const firebaseConfig = typeof __firebase_config !== 'undefined' 
  ? // Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAGBtHIMkWmhmyUzLNiH6ICdA1qp1JikBg",
  authDomain: "lapanbelas-studio.firebaseapp.com",
  projectId: "lapanbelas-studio",
  storageBucket: "lapanbelas-studio.firebasestorage.app",
  messagingSenderId: "760751777642",
  appId: "1:760751777642:web:80c707aa976b2fecdbe713",
  measurementId: "G-RM8WKLS95W"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof __app_id !== 'undefined' ? __app_id : 'lapan-belas-studio-prod';

const GOLD = "#D4AF37";
const DP_AMOUNT = 150000;

// --- Kategori Statis ---
const CATEGORIES = [
  { id: 'wisuda', title: 'Wisuda', icon: <GraduationCap size={22} /> },
  { id: 'family', title: 'Family', icon: <Users size={22} /> },
  { id: 'prewed', title: 'Couple', icon: <Heart size={22} /> },
  { id: 'group', title: 'Group', icon: <Users size={22} /> },
];

// --- Sub-Komponen ---
const InputField = ({ label, name, value, placeholder, type = "text", onChange, required, icon: Icon }) => (
  <div className="space-y-1.5 text-left">
    <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5 ml-1">
      {Icon && <Icon size={12} className="text-[#D4AF37]" />}
      {label} {required && <span className="text-rose-500">*</span>}
    </label>
    <input 
      name={name}
      value={value}
      type={type}
      placeholder={placeholder}
      onChange={onChange}
      className={`w-full p-4 bg-white border-2 border-slate-100 rounded-2xl outline-none focus:border-[#D4AF37] text-sm font-bold transition-all shadow-sm`}
    />
  </div>
);

const ScreenWrapper = ({ children, title, subtitle, hideNav, step, onBack, adminMode }) => (
  <div className={`min-h-screen ${adminMode ? 'bg-slate-50' : 'bg-[#FCFBF7]'} text-slate-900 flex flex-col animate-in fade-in duration-300`}>
    <div className="p-6 pt-10 flex-grow w-full max-w-4xl mx-auto pb-24 text-center sm:text-left">
      {title && <h1 className="text-3xl font-black tracking-tighter uppercase leading-tight text-slate-900">{title}</h1>}
      {subtitle && <p className="text-slate-400 mt-1 text-[10px] font-bold uppercase tracking-[0.2em]">{subtitle}</p>}
      <div className="mt-8">{children}</div>
    </div>
    {!hideNav && (
      <div className="p-6 pb-10 flex justify-between items-center bg-white border-t border-slate-100 sticky bottom-0 z-50 shadow-[0_-4px_20px_rgba(0,0,0,0.03)]">
        <button onClick={onBack} className="p-4 text-slate-400 hover:text-[#D4AF37] transition active:scale-90">
          <ChevronLeft size={24}/>
        </button>
        {!adminMode && (
          <div className="flex gap-1.5">
            {[1,2,3,4,5].map(i => <div key={i} className={`w-1.5 h-1.5 rounded-full transition-all duration-300 ${step >= i ? 'bg-[#D4AF37] w-4' : 'bg-slate-200'}`} />)}
          </div>
        )}
        <div className="w-12" />
      </div>
    )}
  </div>
);

export default function App() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [step, setStep] = useState(0); 
  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  
  // Data States
  const [packages, setPackages] = useState([]);
  const [studioConfig, setStudioConfig] = useState({
    openTime: "09:00",
    closeTime: "17:30",
    closedDay: 5, 
    bufferTime: 5,
    studioEmail: "lapanbelas755@gmail.com"
  });
  const [bookings, setBookings] = useState([]);
  
  // Booking Workflow States
  const [selection, setSelection] = useState({ category: '', package: null, date: '', time: '' });
  const [formData, setFormData] = useState({ name: '', phone: '', email: '', notes: '' });
  const [bookingId, setBookingId] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState(null);

  // Admin UI States
  const [adminTab, setAdminTab] = useState('bookings');
  const [loginForm, setLoginForm] = useState({ 
    email: 'lapanbelas755@gmail.com', 
    password: 'lapanbelas1818' 
  });

  // --- Sequential Auth Logic ---
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (e) { console.error("Auth init failed", e); }
    };
    initAuth();
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsAdmin(u && !u.isAnonymous && u.email === 'lapanbelas755@gmail.com');
      setAuthReady(true);
    });
  }, []);

  // Fetch Core Data
  useEffect(() => {
    if (!authReady || !user) return;
    
    setLoading(true);

    const unsubPackages = onSnapshot(collection(db, 'artifacts', appId, 'public', 'data', 'packages'), (s) => {
      const pData = s.docs.map(d => ({ id: d.id, ...d.data() }));
      if (pData.length === 0 && (isAdmin || user.isAnonymous)) seedInitialPackages();
      else setPackages(pData);
    }, (err) => console.error("Packages error:", err));

    const unsubConfig = onSnapshot(doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'studio'), (s) => {
      if (s.exists()) setStudioConfig(s.data());
      else if (isAdmin) seedInitialConfig();
    }, (err) => console.error("Config error:", err));

    const unsubBookings = onSnapshot(collection(db, 'artifacts', appId, 'public', 'data', 'bookings'), (s) => {
      setBookings(s.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, (err) => console.error("Bookings error:", err));

    return () => { unsubPackages(); unsubConfig(); unsubBookings(); };
  }, [user, authReady, isAdmin]);

  const seedInitialPackages = async () => {
    const initial = [
      { cat: 'wisuda', name: 'Wisuda Bronze', price: 200000, duration: 30, desc: '3 Foto edit, 1 BG, Maks 2 Orang, Cetak 5R' },
      { cat: 'wisuda', name: 'Wisuda Silver', price: 350000, duration: 45, desc: '7 Foto edit, 2 BG, Maks 4 Orang, Cetak 10R' },
      { cat: 'wisuda', name: 'Wisuda Gold', price: 550000, duration: 60, desc: '15 Foto edit, All Files, Cetak 12R + Bingkai' },
      { cat: 'family', name: 'Family Mini', price: 300000, duration: 20, desc: 'Maks 4 Orang, 5 Foto edit, 1 Background' },
      { cat: 'family', name: 'Family Portrait', price: 500000, duration: 40, desc: 'Maks 8 Orang, 12 Foto edit, Cetak 10R' },
      { cat: 'family', name: 'Family Big Group', price: 850000, duration: 60, desc: 'Maks 20 Orang, 25 Edit, All Files, Bingkai 12R' },
      { cat: 'prewed', name: 'Couple Basic', price: 250000, duration: 30, desc: '2 Orang, 5 Foto edit, Kasual Style' },
      { cat: 'prewed', name: 'Engagement Indoor', price: 750000, duration: 60, desc: '15 Edit, 2 Kostum, Cetak 12R + Bingkai' },
      { cat: 'prewed', name: 'Prewed Silver', price: 1500000, duration: 120, desc: '3 Jam Studio, 3 Kostum, 30 Foto Edit' },
      { cat: 'group', name: 'Bestie Fun', price: 150000, duration: 15, desc: 'Maks 5 Orang, 5 Foto edit, Properti Studio' },
      { cat: 'group', name: 'Squad Session', price: 300000, duration: 30, desc: 'Maks 10 Orang, 12 Foto edit' }
    ];
    for (const p of initial) {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'packages'), p);
    }
  };

  const seedInitialConfig = async () => {
    await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'settings', 'studio'), studioConfig);
  };

  // --- Logic ---
  const isFriday = useCallback((dateString) => {
    if (!dateString) return false;
    return new Date(dateString).getDay() === studioConfig.closedDay;
  }, [studioConfig.closedDay]);

  const availableSlots = useMemo(() => {
    if (!selection.package || !selection.date || isFriday(selection.date)) return [];
    const slots = [];
    const [openH, openM] = studioConfig.openTime.split(':').map(Number);
    const [closeH, closeM] = studioConfig.closeTime.split(':').map(Number);
    let currentTime = openH * 60 + openM;
    const endTime = closeH * 60 + closeM;
    const pkgDuration = selection.package.duration;

    while (currentTime + pkgDuration <= endTime) {
      const h = Math.floor(currentTime / 60).toString().padStart(2, '0');
      const m = (currentTime % 60).toString().padStart(2, '0');
      const timeStr = `${h}:${m}`;
      const existingCount = bookings.filter(b => 
        b.date === selection.date && b.time === timeStr && b.status !== 'Cancelled'
      ).length;
      slots.push({ time: timeStr, count: existingCount, available: existingCount < 2 });
      currentTime += (pkgDuration + studioConfig.bufferTime);
    }
    return slots;
  }, [selection.date, selection.package, bookings, isFriday, studioConfig]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    let filteredValue = value;
    if (name === 'name') filteredValue = value.replace(/[^a-zA-Z\s]/g, '');
    else if (name === 'phone') filteredValue = value.replace(/\D/g, '');
    setFormData(prev => ({ ...prev, [name]: filteredValue }));
  };

  const handleBookingSubmit = async () => {
    if (!user || !formData.name || !formData.phone || !selection.time || !selection.date) return;
    setLoading(true);
    try {
      const sisaPayment = selection.package.price - DP_AMOUNT;
      const data = {
        userId: user.uid,
        ...selection, ...formData,
        packageId: selection.package.id,
        packageName: selection.package.name,
        price: selection.package.price,
        dpAmount: DP_AMOUNT,
        remainingBalance: sisaPayment,
        status: 'Unpaid',
        createdAt: new Date().toISOString()
      };
      const docRef = await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'bookings'), data);
      setBookingId(docRef.id);
      setStep(3);
    } catch (e) { console.error("Booking failed:", e); }
    setLoading(false);
  };

  const confirmPayment = async () => {
    if (!user || !bookingId) return;
    setLoading(true);
    try {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'bookings', bookingId), { 
        status: 'Confirmed', paymentMethod 
      });
      setStep(4);
    } catch (e) { console.error("Payment failed:", e); }
    setLoading(false);
  };

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    try {
      await signInWithEmailAndPassword(auth, loginForm.email, loginForm.password);
      setStep(6);
    } catch (err) {
      alert("Login Gagal. Pastikan kredensial benar.");
    }
  };

  const updatePackageField = async (id, field, value) => {
    const updateData = {};
    updateData[field] = (field === 'price' || field === 'duration') ? Number(value) : value;
    await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'packages', id), updateData);
  };

  const deletePackage = async (id) => {
    if(window.confirm("Hapus paket ini secara permanen?")) {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'packages', id));
    }
  };

  // --- VIEWS ---

  if (loading && step === 0) return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <div className="w-10 h-10 border-4 border-[#D4AF37] border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  if (step === 0) return (
    <div className="min-h-screen bg-white flex flex-col justify-center items-center p-8 text-center animate-in fade-in duration-500">
      <div className="w-20 h-20 bg-black rounded-full flex items-center justify-center mb-8 shadow-2xl border-2 border-[#D4AF37]">
        <Camera className="text-[#D4AF37]" size={32} />
      </div>
      <h1 className="text-4xl font-black text-slate-900 tracking-tighter uppercase leading-none mb-2">Lapan Belas</h1>
      <p className="text-[#D4AF37] font-bold tracking-[0.4em] text-[10px] uppercase mb-16 italic">Premium Photo Studio</p>
      <div className="flex flex-col gap-4 w-full max-w-xs">
        <button onClick={() => setStep(1)} className="bg-black text-white px-12 py-5 rounded-full font-black text-xs uppercase tracking-widest shadow-xl active:scale-95 transition-all">
          Mulai Reservasi
        </button>
        <button onClick={() => setStep(5)} className="text-[10px] font-black uppercase text-slate-400 hover:text-[#D4AF37] transition-all flex items-center justify-center gap-2">
           <LayoutDashboard size={12} /> Admin Login
        </button>
      </div>
    </div>
  );

  if (step === 1) return (
    <div className="min-h-screen bg-[#FCFBF7] p-6 pt-12 animate-in slide-in-from-right-4 duration-300">
      <div className="max-w-xl mx-auto">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-black tracking-tighter uppercase leading-tight text-slate-900">Pilih Paket</h1>
            <p className="text-slate-400 mt-1 text-[10px] font-bold uppercase tracking-[0.2em]">Koleksi Foto Eksklusif Kami</p>
          </div>
          <button onClick={() => setStep(0)} className="p-2 bg-white rounded-full shadow-sm text-slate-400"><ChevronLeft size={20}/></button>
        </div>
        
        <div className="mt-10 grid grid-cols-2 gap-3 mb-10">
          {CATEGORIES.map(cat => (
            <button 
              key={cat.id}
              onClick={() => setSelection({...selection, category: cat.id})}
              className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-2 ${selection.category === cat.id ? 'border-[#D4AF37] bg-white shadow-md' : 'border-transparent bg-white shadow-sm'}`}
            >
              <div className={selection.category === cat.id ? 'text-[#D4AF37]' : 'text-slate-300'}>{cat.icon}</div>
              <span className="text-[10px] font-black uppercase tracking-widest">{cat.title}</span>
            </button>
          ))}
        </div>

        {selection.category && (
          <div className="space-y-3 animate-in fade-in">
            {packages.filter(p => p.cat === selection.category).map(pkg => (
              <button 
                key={pkg.id}
                onClick={() => { setSelection({...selection, package: pkg}); setStep(2); }}
                className="w-full text-left p-6 bg-white rounded-3xl border-2 border-transparent hover:border-[#D4AF37] shadow-sm transition-all flex justify-between items-center group"
              >
                <div className="flex-grow pr-4 text-left">
                  <h4 className="text-sm font-black uppercase tracking-tight text-slate-800">{pkg.name}</h4>
                  <p className="text-[9px] text-[#D4AF37] font-black uppercase mt-1 tracking-widest mb-1">Rp {pkg.price.toLocaleString()} • {pkg.duration}m Sesi</p>
                  <p className="text-[9px] text-slate-400 font-bold uppercase tracking-wider line-clamp-1">{pkg.desc}</p>
                </div>
                <ChevronRight size={16} className="text-slate-200 group-hover:text-[#D4AF37] shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  if (step === 2) return (
    <ScreenWrapper title="Booking Detail" subtitle={`${selection.package?.name} • Rp ${selection.package?.price.toLocaleString()}`} step={step} onBack={() => setStep(1)}>
        <div className="bg-white rounded-[40px] p-8 shadow-sm border border-slate-100 space-y-8">
          <div className="space-y-4">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
              <CalendarIcon size={14} className="text-[#D4AF37]" /> 1. Pilih Tanggal
            </label>
            <input 
              type="date" 
              value={selection.date}
              min={new Date().toISOString().split('T')[0]}
              className={`w-full p-4 bg-slate-50 border-2 rounded-2xl outline-none focus:border-[#D4AF37] font-bold ${isFriday(selection.date) ? 'border-rose-100 text-rose-500' : 'border-transparent'}`}
              onChange={e => setSelection({...selection, date: e.target.value, time: ''})}
            />
            {isFriday(selection.date) && <p className="text-[9px] font-black text-rose-500 uppercase tracking-widest ml-1 text-left">Maaf, Studio Libur Hari Ini</p>}
          </div>

          {selection.date && !isFriday(selection.date) && (
            <div className="space-y-4 animate-in fade-in">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <Clock size={14} className="text-[#D4AF37]" /> 2. Pilih Jam
              </label>
              <div className="grid grid-cols-3 gap-2">
                {availableSlots.map(slot => (
                  <button
                    key={slot.time}
                    disabled={!slot.available}
                    onClick={() => setSelection({...selection, time: slot.time})}
                    className={`py-3 text-[10px] font-black rounded-xl border-2 transition-all ${
                      !slot.available ? 'bg-slate-50 text-slate-200 border-transparent cursor-not-allowed opacity-50' : 
                      selection.time === slot.time ? 'bg-black text-white border-black shadow-lg scale-105' : 'bg-white border-slate-100 text-slate-900 shadow-sm active:bg-slate-50'
                    }`}
                  >
                    {slot.time}
                    {!slot.available && <span className="block text-[7px] text-rose-500 mt-0.5 uppercase">Full</span>}
                    {slot.available && slot.count === 1 && <span className="block text-[7px] text-[#D4AF37] mt-0.5 uppercase">1/2</span>}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-5 pt-4 border-t border-slate-50">
            <InputField label="Nama Lengkap" name="name" value={formData.name} placeholder="Isi nama Anda..." required icon={User} onChange={handleInputChange} />
            <InputField label="Nomor WhatsApp" name="phone" value={formData.phone} placeholder="08xxxxxxxxxx" type="tel" required icon={Phone} onChange={handleInputChange} />
            <InputField label="Email Aktif" name="email" value={formData.email} placeholder="username@gmail.com" type="email" icon={Mail} onChange={handleInputChange} />
            <div className="space-y-1.5 text-left">
              <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5 ml-1">Catatan Khusus (Opsional)</label>
              <textarea 
                className="w-full p-4 bg-slate-50 border-2 border-transparent rounded-2xl outline-none focus:border-[#D4AF37] text-sm font-bold min-h-[100px]"
                placeholder="Konsep foto, kostum, dll..."
                onChange={e => setFormData({...formData, notes: e.target.value})}
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm space-y-4 mt-6">
            <div className="flex items-center gap-2 mb-2">
                <Receipt size={16} className="text-[#D4AF37]" />
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Ringkasan Pembayaran</h3>
            </div>
            <div className="space-y-2">
                <div className="flex justify-between text-xs font-bold uppercase">
                    <span className="text-slate-400">Total Harga Paket</span>
                    <span className="text-slate-900 tracking-tight text-right">Rp {selection.package?.price.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-xs font-bold uppercase">
                    <span className="text-slate-400">DP (Wajib Bayar Sekarang)</span>
                    <span className="text-[#D4AF37] text-right">Rp {DP_AMOUNT.toLocaleString()}</span>
                </div>
                <div className="pt-2 border-t border-dashed border-slate-100 flex justify-between text-sm font-black uppercase">
                    <span className="text-slate-800">Sisa Pelunasan di Studio</span>
                    <span className="text-rose-500 text-right">Rp {(selection.package?.price - DP_AMOUNT).toLocaleString()}</span>
                </div>
            </div>
            <div className="p-3 bg-indigo-50/50 rounded-xl flex gap-3 items-center">
                <Info size={14} className="text-indigo-500 shrink-0" />
                <p className="text-[9px] text-indigo-600 font-bold uppercase tracking-widest leading-relaxed text-left text-balance">
                    Sisa pelunasan dibayarkan di studio saat kedatangan sebelum photoshoot dimulai.
                </p>
            </div>
        </div>

        <div className="p-6 bg-white rounded-3xl border border-slate-100 shadow-sm space-y-4 mt-6">
          <button 
            disabled={!formData.name || !formData.phone || !selection.time || !selection.date || loading}
            onClick={handleBookingSubmit}
            className="w-full bg-black text-white py-5 rounded-full font-black text-xs uppercase tracking-[0.3em] shadow-xl disabled:opacity-20 transition-all active:scale-95"
          >
            {loading ? "Menyimpan..." : "Konfirmasi Booking"}
          </button>
        </div>
    </ScreenWrapper>
  );

  if (step === 3) return (
    <div className="min-h-screen bg-[#FCFBF7] p-6 flex flex-col justify-center items-center animate-in zoom-in-95 duration-500">
      <div className="bg-white rounded-[40px] shadow-2xl border border-slate-100 overflow-hidden w-full max-w-md">
        <div className="bg-slate-900 p-8 text-white text-left">
          <p className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-widest mb-1">Lapan Belas Checkout</p>
          <div className="flex justify-between items-end">
            <h2 className="text-2xl font-black tracking-tight text-white">Bayar DP</h2>
            <p className="text-xl font-black text-[#D4AF37]">Rp {DP_AMOUNT.toLocaleString()}</p>
          </div>
        </div>
        <div className="p-8 space-y-6 text-left">
          <div className="space-y-3">
            {[
              { id: 'QRIS', label: 'QRIS / E-Wallet', desc: 'Dana, OVO, GoPay', icon: <QrCode size={20}/> },
              { id: 'VA', label: 'Virtual Account', desc: 'BCA, BNI, Mandiri', icon: <Landmark size={20}/> },
            ].map(method => (
              <button key={method.id} onClick={() => setPaymentMethod(method.id)} className={`w-full p-5 rounded-2xl border-2 transition-all flex items-center gap-4 text-left ${paymentMethod === method.id ? 'border-[#D4AF37] bg-[#D4AF37]/5' : 'border-slate-50 hover:border-slate-100'}`}>
                <div className={`p-2 rounded-xl ${paymentMethod === method.id ? 'bg-[#D4AF37] text-white' : 'bg-slate-100 text-slate-400'}`}>{method.icon}</div>
                <div className="flex-grow text-left">
                  <p className="text-xs font-black uppercase text-slate-800">{method.label}</p>
                  <p className="text-[9px] text-slate-400 font-bold uppercase">{method.desc}</p>
                </div>
                {paymentMethod === method.id && <CheckCircle2 className="text-[#D4AF37]" size={16}/>}
              </button>
            ))}
          </div>
          <button disabled={!paymentMethod || loading} onClick={confirmPayment} className="w-full bg-black text-white py-5 rounded-full font-black text-xs uppercase tracking-[0.2em] shadow-xl active:scale-95 transition-all disabled:opacity-30">
            {loading ? "Processing..." : `Bayar DP Sekarang`}
          </button>
        </div>
      </div>
      <button onClick={() => setStep(2)} className="mt-8 text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-black text-center">Kembali ke Detail</button>
    </div>
  );

  if (step === 4) return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-center p-8 text-center animate-in zoom-in-95 duration-500">
      <div className="w-20 h-20 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center mb-10 shadow-lg border-2 border-emerald-100">
        <CheckCircle2 size={40} />
      </div>
      <h2 className="text-4xl font-black text-slate-900 uppercase tracking-tighter mb-4 leading-none text-balance text-center">Booking<br/><span className="text-[#D4AF37]">Confirmed!</span></h2>
      <p className="text-slate-400 text-[10px] mb-12 uppercase font-bold tracking-[0.3em] max-w-[250px] leading-relaxed text-center mx-auto">
        Terima kasih, {formData.name}. Jadwal Anda telah aman di sistem Lapan Belas Studio.
      </p>
      <button onClick={() => window.location.reload()} className="bg-black text-white px-12 py-5 rounded-full font-black text-[10px] uppercase tracking-[0.2em] shadow-xl w-full max-w-xs transition-all active:scale-95 mx-auto">
        Selesai
      </button>
    </div>
  );

  if (step === 5) return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-6 text-white">
      <div className="w-full max-w-sm bg-slate-800 rounded-[40px] p-10 shadow-2xl border border-slate-700">
        <div className="flex items-center gap-3 mb-10 text-left">
          <div className="w-10 h-10 bg-[#D4AF37] rounded-xl flex items-center justify-center text-black">
            <LayoutDashboard size={20} />
          </div>
          <div>
            <h2 className="text-xl font-black uppercase tracking-tight leading-none text-white">Admin Console</h2>
            <p className="text-[8px] text-[#D4AF37] font-bold uppercase tracking-widest mt-1">Management Access</p>
          </div>
        </div>
        <form onSubmit={handleAdminLogin} className="space-y-4 text-left">
          <input type="email" value={loginForm.email} className="w-full p-4 bg-slate-900 border border-slate-700 rounded-2xl outline-none focus:border-[#D4AF37] text-sm font-bold text-white" onChange={e => setLoginForm({...loginForm, email: e.target.value})} />
          <input type="password" value={loginForm.password} className="w-full p-4 bg-slate-900 border border-slate-700 rounded-2xl outline-none focus:border-[#D4AF37] text-sm font-bold text-white" onChange={e => setLoginForm({...loginForm, password: e.target.value})} />
          <button className="w-full bg-[#D4AF37] text-black py-4 rounded-full font-black uppercase text-xs tracking-widest mt-4 shadow-xl active:scale-95 transition-all">Login Now</button>
        </form>
        <button onClick={() => setStep(0)} className="mt-8 w-full text-[10px] font-bold text-slate-500 uppercase tracking-widest text-center">Back to Studio</button>
      </div>
    </div>
  );

  if (step === 6) return (
    <ScreenWrapper title="Admin Console" subtitle="Lapan Belas Management" adminMode hideNav onBack={() => {}}>
      <div className="flex gap-2 overflow-x-auto pb-4 custom-scrollbar">
        {['bookings', 'packages', 'settings'].map(tab => (
          <button key={tab} onClick={() => setAdminTab(tab)} className={`px-6 py-3 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${adminTab === tab ? 'bg-black text-white shadow-lg' : 'bg-white text-slate-400 border border-slate-100'}`}>
            {tab === 'bookings' ? 'Reservasi' : tab === 'packages' ? 'Pricelist' : 'Info Studio'}
          </button>
        ))}
        <button onClick={() => { signOut(auth); setStep(0); }} className="px-6 py-3 rounded-full text-[10px] font-black uppercase tracking-widest bg-rose-50 text-rose-500 ml-auto transition-all">Log Out</button>
      </div>

      <div className="mt-8">
        {adminTab === 'bookings' && (
          <div className="space-y-4 animate-in fade-in">
            {bookings.length === 0 && <p className="text-center text-slate-400 py-20 font-bold uppercase text-[10px] tracking-widest">Kosong.</p>}
            {bookings.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt)).map(b => (
              <div key={b.id} className="bg-white p-6 rounded-[32px] border border-slate-100 shadow-sm flex flex-col md:flex-row gap-4 justify-between items-center text-left">
                <div className="flex-grow">
                  <span className={`text-[8px] font-black uppercase px-2 py-1 rounded-full ${b.status === 'Confirmed' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>{b.status}</span>
                  <p className="text-xs font-black uppercase text-slate-900 mt-2">{b.name}</p>
                  <div className="grid grid-cols-2 gap-x-8 gap-y-1 mt-1">
                    <p className="text-[10px] font-bold text-slate-400">{b.phone}</p>
                    <p className="text-[10px] font-bold text-slate-400">{b.date} | {b.time}</p>
                  </div>
                </div>
                <div className="text-right min-w-[120px]">
                  <p className="text-xs font-black text-rose-500 uppercase">Sisa Rp {b.remainingBalance?.toLocaleString()}</p>
                  <button onClick={async () => { if(window.confirm('Hapus?')) await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'bookings', b.id)) }} className="text-[8px] font-bold uppercase text-slate-300 hover:text-rose-500 mt-2">Delete</button>
                </div>
              </div>
            ))}
          </div>
        )}

        {adminTab === 'packages' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-in fade-in">
            {packages.map(p => (
              <div key={p.id} className="bg-white p-8 rounded-[40px] border border-slate-100 shadow-sm space-y-6">
                <div className="flex justify-between items-start">
                  <div className="w-full text-left">
                    <input defaultValue={p.name} onBlur={(e) => updatePackageField(p.id, 'name', e.target.value)} className="text-base font-black text-slate-900 uppercase tracking-tight w-full bg-transparent border-b border-transparent focus:border-[#D4AF37] outline-none" />
                    <p className="text-[8px] font-black text-[#D4AF37] uppercase tracking-widest">{p.cat}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <input type="number" defaultValue={p.price} onBlur={(e) => updatePackageField(p.id, 'price', e.target.value)} className="p-4 bg-slate-50 rounded-2xl text-xs font-black focus:border-[#D4AF37] outline-none border-2 border-transparent transition-all" />
                  <input type="number" defaultValue={p.duration} onBlur={(e) => updatePackageField(p.id, 'duration', e.target.value)} className="p-4 bg-slate-50 rounded-2xl text-xs font-black focus:border-[#D4AF37] outline-none border-2 border-transparent transition-all" />
                </div>
                <div className="text-left">
                  <label className="text-[8px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 flex items-center gap-1.5"><Edit3 size={10} /> Item Yang Didapat</label>
                  <textarea defaultValue={p.desc} onBlur={(e) => updatePackageField(p.id, 'desc', e.target.value)} placeholder="Frame, File, Orang dll..." className="w-full p-4 bg-slate-50 rounded-[24px] text-[11px] font-bold text-slate-700 focus:border-[#D4AF37] outline-none border-2 border-transparent min-h-[100px]" />
                </div>
              </div>
            ))}
          </div>
        )}

        {adminTab === 'settings' && (
          <div className="max-w-md bg-white p-8 rounded-[40px] shadow-sm border border-slate-100 space-y-8 animate-in slide-in-from-bottom-4 mx-auto sm:mx-0">
            <div className="space-y-4">
              <h3 className="text-sm font-black uppercase tracking-tight border-b pb-2 flex items-center gap-2"><Clock size={16} className="text-[#D4AF37]" /> Jam Operasional</h3>
              <div className="grid grid-cols-2 gap-4">
                <InputField label="Buka Jam" value={studioConfig.openTime} type="time" onChange={e => setStudioConfig({...studioConfig, openTime: e.target.value})} />
                <InputField label="Tutup Jam" value={studioConfig.closeTime} type="time" onChange={e => setStudioConfig({...studioConfig, closeTime: e.target.value})} />
              </div>
            </div>
            <button onClick={seedInitialConfig} className="w-full bg-black text-white py-5 rounded-full font-black text-xs uppercase tracking-widest flex items-center justify-center gap-3 shadow-xl active:scale-95 transition-all">
              <Save size={16} /> Simpan Perubahan
            </button>
          </div>
        )}
      </div>
    </ScreenWrapper>
  );

  return null;
}