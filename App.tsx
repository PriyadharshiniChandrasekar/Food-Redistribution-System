/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  PlusCircle, 
  History, 
  Users, 
  LogOut, 
  Menu, 
  X, 
  Utensils, 
  Truck, 
  ShieldCheck,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  BrainCircuit,
  ChevronRight,
  Package,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- Types ---
type Role = 'donor' | 'volunteer' | 'admin';

interface User {
  id: number;
  name: string;
  email: string;
  role: Role;
}

interface Donation {
  id: number;
  food_name: string;
  food_type: string;
  quantity: string;
  expiry_time: string;
  pickup_location: string;
  status: 'available' | 'claimed' | 'picked_up' | 'delivered';
  created_at: string;
  donor_name?: string;
}

interface Pickup {
  id: number;
  donation_id: number;
  food_name: string;
  quantity: string;
  pickup_location: string;
  donation_status: string;
  donor_name: string;
  status: string;
}

// --- Auth Context ---
interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (token: string, user: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
  }, []);

  const login = (newToken: string, newUser: User) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(newUser));
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

// --- Components ---

const Navbar = ({ onToggleSidebar }: { onToggleSidebar: () => void }) => {
  const { user, logout } = useAuth();
  return (
    <nav className="h-16 border-b border-black/5 bg-white/80 backdrop-blur-md fixed top-0 w-full z-50 px-4 flex items-center justify-between">
      <div className="flex items-center gap-3">
        <button onClick={onToggleSidebar} className="p-2 hover:bg-black/5 rounded-lg lg:hidden">
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center text-white">
            <Utensils className="w-5 h-5" />
          </div>
          <span className="font-bold text-lg tracking-tight">FoodShare</span>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <div className="hidden sm:flex flex-col items-end">
          <span className="text-sm font-medium">{user?.name}</span>
          <span className="text-[10px] uppercase tracking-wider text-black/40 font-bold">{user?.role}</span>
        </div>
        <button 
          onClick={logout}
          className="p-2 hover:bg-red-50 text-red-600 rounded-lg transition-colors"
          title="Logout"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </div>
    </nav>
  );
};

const Sidebar = ({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) => {
  const { user } = useAuth();
  
  const menuItems = {
    donor: [
      { icon: LayoutDashboard, label: 'Dashboard', id: 'dashboard' },
      { icon: PlusCircle, label: 'Donate Food', id: 'donate' },
      { icon: History, label: 'My Donations', id: 'history' },
    ],
    volunteer: [
      { icon: LayoutDashboard, label: 'Available Food', id: 'available' },
      { icon: Truck, label: 'My Pickups', id: 'pickups' },
    ],
    admin: [
      { icon: LayoutDashboard, label: 'Overview', id: 'overview' },
      { icon: Users, label: 'Manage Users', id: 'users' },
      { icon: BrainCircuit, label: 'AI Insights', id: 'ai' },
    ]
  };

  const items = user ? menuItems[user.role] : [];

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>
      <aside className={`
        fixed top-16 bottom-0 left-0 w-64 bg-white border-r border-black/5 z-40 transition-transform lg:translate-x-0
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="p-4 flex flex-col gap-2">
          {items.map((item) => (
            <button
              key={item.id}
              className="flex items-center gap-3 p-3 rounded-xl hover:bg-black/5 text-black/60 hover:text-black transition-all group"
            >
              <item.icon className="w-5 h-5 group-hover:scale-110 transition-transform" />
              <span className="font-medium">{item.label}</span>
            </button>
          ))}
        </div>
      </aside>
    </>
  );
};

// --- Pages ---

const LoginPage = () => {
  const { login } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [formData, setFormData] = useState({ name: '', email: '', password: '', role: 'donor' as Role });
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Something went wrong');
      
      if (isRegister) {
        setIsRegister(false);
        alert('Registration successful! Please login.');
      } else {
        login(data.token, data.user);
      }
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F5] flex items-center justify-center p-4">
      <motion.div 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="w-full max-w-md bg-white rounded-3xl shadow-xl shadow-black/5 p-8 border border-black/5"
      >
        <div className="flex flex-col items-center mb-8">
          <div className="w-12 h-12 bg-emerald-600 rounded-2xl flex items-center justify-center text-white mb-4">
            <Utensils className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            {isRegister ? 'Create Account' : 'Welcome Back'}
          </h1>
          <p className="text-black/40 text-sm mt-1">
            {isRegister ? 'Join the food redistribution network' : 'Sign in to your account'}
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isRegister && (
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-black/40 mb-1.5 block ml-1">Full Name</label>
              <input 
                required
                type="text" 
                className="w-full px-4 py-3 rounded-2xl bg-black/5 border-transparent focus:bg-white focus:border-emerald-600 outline-none transition-all"
                placeholder="John Doe"
                value={formData.name}
                onChange={e => setFormData({...formData, name: e.target.value})}
              />
            </div>
          )}
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-black/40 mb-1.5 block ml-1">Email Address</label>
            <input 
              required
              type="email" 
              className="w-full px-4 py-3 rounded-2xl bg-black/5 border-transparent focus:bg-white focus:border-emerald-600 outline-none transition-all"
              placeholder="name@example.com"
              value={formData.email}
              onChange={e => setFormData({...formData, email: e.target.value})}
            />
          </div>
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-black/40 mb-1.5 block ml-1">Password</label>
            <input 
              required
              type="password" 
              className="w-full px-4 py-3 rounded-2xl bg-black/5 border-transparent focus:bg-white focus:border-emerald-600 outline-none transition-all"
              placeholder="••••••••"
              value={formData.password}
              onChange={e => setFormData({...formData, password: e.target.value})}
            />
          </div>
          {isRegister && (
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-black/40 mb-1.5 block ml-1">I am a...</label>
              <div className="grid grid-cols-2 gap-3">
                {(['donor', 'volunteer'] as Role[]).map(role => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setFormData({...formData, role})}
                    className={`
                      py-3 rounded-2xl border-2 transition-all font-medium capitalize
                      ${formData.role === role ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-black/5 hover:border-black/20'}
                    `}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button 
            type="submit"
            className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold tracking-tight shadow-lg shadow-emerald-600/20 transition-all mt-4"
          >
            {isRegister ? 'Sign Up' : 'Sign In'}
          </button>
        </form>

        <div className="mt-8 text-center">
          <button 
            onClick={() => setIsRegister(!isRegister)}
            className="text-sm font-medium text-black/60 hover:text-black transition-colors"
          >
            {isRegister ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

const DonorDashboard = () => {
  const { token } = useAuth();
  const [donations, setDonations] = useState<Donation[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    food_name: '',
    food_type: 'Veg',
    quantity: '',
    expiry_time: '',
    pickup_location: '',
    pickup_time: ''
  });

  const fetchDonations = async () => {
    const res = await fetch('/api/donations/my', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const data = await res.json();
    setDonations(data);
  };

  useEffect(() => { fetchDonations(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/donations', {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(formData)
    });
    if (res.ok) {
      setShowForm(false);
      fetchDonations();
      setFormData({ food_name: '', food_type: 'Veg', quantity: '', expiry_time: '', pickup_location: '', pickup_time: '' });
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Donor Dashboard</h1>
          <p className="text-black/40">Manage your food donations and track pickups</p>
        </div>
        <button 
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold shadow-lg shadow-emerald-600/20 hover:bg-emerald-700 transition-all"
        >
          <PlusCircle className="w-5 h-5" />
          Donate Food
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <History className="w-5 h-5 text-emerald-600" />
            Recent Donations
          </h2>
          {donations.length === 0 ? (
            <div className="bg-white p-12 rounded-3xl border border-black/5 flex flex-col items-center text-center">
              <Package className="w-12 h-12 text-black/10 mb-4" />
              <p className="text-black/40 font-medium">No donations yet. Start by sharing excess food!</p>
            </div>
          ) : (
            donations.map(donation => (
              <div key={donation.id} className="bg-white p-5 rounded-3xl border border-black/5 flex items-center justify-between group hover:shadow-lg hover:shadow-black/5 transition-all">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center text-emerald-600">
                    <Utensils className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-bold">{donation.food_name}</h3>
                    <div className="flex items-center gap-3 text-xs text-black/40 font-medium mt-1">
                      <span className="flex items-center gap-1"><Package className="w-3 h-3" /> {donation.quantity}</span>
                      <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {donation.pickup_location}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className={`
                    px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider
                    ${donation.status === 'available' ? 'bg-blue-50 text-blue-600' : 
                      donation.status === 'claimed' ? 'bg-amber-50 text-amber-600' :
                      donation.status === 'delivered' ? 'bg-emerald-50 text-emerald-600' : 'bg-black/5 text-black/40'}
                  `}>
                    {donation.status}
                  </span>
                  <ChevronRight className="w-5 h-5 text-black/10 group-hover:text-black/20 transition-colors" />
                </div>
              </div>
            ))
          )}
        </div>

        <div className="space-y-6">
          <div className="bg-emerald-900 text-white p-6 rounded-3xl shadow-xl shadow-emerald-900/20 relative overflow-hidden">
            <div className="relative z-10">
              <h3 className="text-emerald-300 text-xs font-bold uppercase tracking-wider mb-1">Impact</h3>
              <div className="text-4xl font-bold mb-2">124</div>
              <p className="text-emerald-200/60 text-sm leading-relaxed">Meals saved and distributed to people in need this month.</p>
            </div>
            <Utensils className="absolute -right-4 -bottom-4 w-32 h-32 text-white/5 rotate-12" />
          </div>
          
          <div className="bg-white p-6 rounded-3xl border border-black/5">
            <h3 className="font-bold mb-4 flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-600" />
              Pickup Schedule
            </h3>
            <div className="space-y-4">
              <div className="p-3 bg-black/5 rounded-2xl">
                <p className="text-xs font-bold text-black/40 uppercase tracking-wider">Today, 2:00 PM</p>
                <p className="text-sm font-medium mt-1">NGO "Hope" picking up 20kg Rice</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowForm(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-3xl p-8 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold">Donate Excess Food</h2>
                <button onClick={() => setShowForm(false)} className="p-2 hover:bg-black/5 rounded-xl"><X className="w-5 h-5" /></button>
              </div>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-black/40 mb-1.5 block ml-1">Food Name</label>
                    <input required className="w-full px-4 py-3 rounded-2xl bg-black/5 outline-none focus:bg-white focus:ring-2 focus:ring-emerald-600/20" placeholder="e.g. Cooked Rice & Curry" value={formData.food_name} onChange={e => setFormData({...formData, food_name: e.target.value})} />
                  </div>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-black/40 mb-1.5 block ml-1">Type</label>
                    <select className="w-full px-4 py-3 rounded-2xl bg-black/5 outline-none" value={formData.food_type} onChange={e => setFormData({...formData, food_type: e.target.value})}>
                      <option>Veg</option>
                      <option>Non-Veg</option>
                      <option>Both</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-black/40 mb-1.5 block ml-1">Quantity</label>
                    <input required className="w-full px-4 py-3 rounded-2xl bg-black/5 outline-none" placeholder="e.g. 10 kg / 20 plates" value={formData.quantity} onChange={e => setFormData({...formData, quantity: e.target.value})} />
                  </div>
                  <div className="col-span-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-black/40 mb-1.5 block ml-1">Pickup Location</label>
                    <input required className="w-full px-4 py-3 rounded-2xl bg-black/5 outline-none" placeholder="Full address" value={formData.pickup_location} onChange={e => setFormData({...formData, pickup_location: e.target.value})} />
                  </div>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-black/40 mb-1.5 block ml-1">Expiry Time</label>
                    <input required type="datetime-local" className="w-full px-4 py-3 rounded-2xl bg-black/5 outline-none" value={formData.expiry_time} onChange={e => setFormData({...formData, expiry_time: e.target.value})} />
                  </div>
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-black/40 mb-1.5 block ml-1">Pickup Time</label>
                    <input required type="datetime-local" className="w-full px-4 py-3 rounded-2xl bg-black/5 outline-none" value={formData.pickup_time} onChange={e => setFormData({...formData, pickup_time: e.target.value})} />
                  </div>
                </div>
                <button type="submit" className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold mt-4 shadow-lg shadow-emerald-600/20">Post Donation</button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const VolunteerDashboard = () => {
  const { token } = useAuth();
  const [available, setAvailable] = useState<Donation[]>([]);
  const [myPickups, setMyPickups] = useState<Pickup[]>([]);
  const [tab, setTab] = useState<'available' | 'pickups'>('available');

  const fetchData = async () => {
    const [resAvail, resPickups] = await Promise.all([
      fetch('/api/donations/available', { headers: { 'Authorization': `Bearer ${token}` } }),
      fetch('/api/donations/my-pickups', { headers: { 'Authorization': `Bearer ${token}` } })
    ]);
    setAvailable(await resAvail.json());
    setMyPickups(await resPickups.json());
  };

  useEffect(() => { fetchData(); }, []);

  const claimDonation = async (id: number) => {
    const res = await fetch(`/api/donations/${id}/claim`, {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok) fetchData();
  };

  const updateStatus = async (id: number, status: string) => {
    const res = await fetch(`/api/pickups/${id}/status`, {
      method: 'PATCH',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ status })
    });
    if (res.ok) fetchData();
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Volunteer Dashboard</h1>
        <p className="text-black/40">Find and manage food pickups in your area</p>
      </div>

      <div className="flex gap-4 mb-8">
        <button 
          onClick={() => setTab('available')}
          className={`px-6 py-3 rounded-2xl font-bold transition-all ${tab === 'available' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'bg-white border border-black/5 text-black/60'}`}
        >
          Available Donations
        </button>
        <button 
          onClick={() => setTab('pickups')}
          className={`px-6 py-3 rounded-2xl font-bold transition-all ${tab === 'pickups' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/20' : 'bg-white border border-black/5 text-black/60'}`}
        >
          My Pickups
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {tab === 'available' ? (
          available.map(item => (
            <motion.div 
              layout
              key={item.id} 
              className="bg-white rounded-3xl border border-black/5 overflow-hidden hover:shadow-xl hover:shadow-black/5 transition-all"
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <span className="px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-[10px] font-bold uppercase tracking-wider">{item.food_type}</span>
                  <span className="text-xs text-black/40 font-medium flex items-center gap-1"><Clock className="w-3 h-3" /> Expires: {new Date(item.expiry_time).toLocaleTimeString()}</span>
                </div>
                <h3 className="text-xl font-bold mb-2">{item.food_name}</h3>
                <div className="space-y-2 mb-6">
                  <div className="flex items-center gap-2 text-sm text-black/60">
                    <Package className="w-4 h-4" /> {item.quantity}
                  </div>
                  <div className="flex items-center gap-2 text-sm text-black/60">
                    <MapPin className="w-4 h-4" /> {item.pickup_location}
                  </div>
                  <div className="flex items-center gap-2 text-sm text-black/60">
                    <Users className="w-4 h-4" /> Donor: {item.donor_name}
                  </div>
                </div>
                <button 
                  onClick={() => claimDonation(item.id)}
                  className="w-full py-3 bg-black text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-emerald-600 transition-colors"
                >
                  Claim Pickup <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          ))
        ) : (
          myPickups.map(pickup => (
            <div key={pickup.id} className="bg-white rounded-3xl border border-black/5 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold">{pickup.food_name}</h3>
                <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${pickup.status === 'delivered' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                  {pickup.status}
                </span>
              </div>
              <div className="space-y-2 mb-6 text-sm text-black/60">
                <p className="flex items-center gap-2"><MapPin className="w-4 h-4" /> {pickup.pickup_location}</p>
                <p className="flex items-center gap-2"><Users className="w-4 h-4" /> {pickup.donor_name}</p>
              </div>
              {pickup.status === 'pending' && (
                <button 
                  onClick={() => updateStatus(pickup.id, 'picked_up')}
                  className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold"
                >
                  Mark as Picked Up
                </button>
              )}
              {pickup.status === 'picked_up' && (
                <button 
                  onClick={() => updateStatus(pickup.id, 'delivered')}
                  className="w-full py-3 bg-emerald-600 text-white rounded-xl font-bold"
                >
                  Mark as Delivered
                </button>
              )}
              {pickup.status === 'delivered' && (
                <div className="flex items-center justify-center gap-2 text-emerald-600 font-bold py-3">
                  <CheckCircle2 className="w-5 h-5" /> Delivered
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

const AdminDashboard = () => {
  const { token } = useAuth();
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [aiInsights, setAiInsights] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState(false);

  const fetchData = async () => {
    const [resStats, resUsers] = await Promise.all([
      fetch('/api/admin/stats', { headers: { 'Authorization': `Bearer ${token}` } }),
      fetch('/api/admin/users', { headers: { 'Authorization': `Bearer ${token}` } })
    ]);
    setStats(await resStats.json());
    setUsers(await resUsers.json());
  };

  useEffect(() => { fetchData(); }, []);

  const generateAiInsights = async () => {
    setLoadingAi(true);
    const res = await fetch('/api/ai/suggestions', { headers: { 'Authorization': `Bearer ${token}` } });
    const data = await res.json();
    setAiInsights(data.suggestions);
    setLoadingAi(false);
  };

  const updateUserStatus = async (id: number, status: string) => {
    const res = await fetch(`/api/admin/users/${id}/status`, {
      method: 'PATCH',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ status })
    });
    if (res.ok) fetchData();
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Admin Console</h1>
        <p className="text-black/40">System-wide monitoring and management</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        {[
          { label: 'Total Donations', value: stats?.totalDonations || 0, icon: Package, color: 'bg-blue-500' },
          { label: 'Meals Delivered', value: stats?.totalDelivered || 0, icon: CheckCircle2, color: 'bg-emerald-500' },
          { label: 'Active Donors', value: stats?.activeDonors || 0, icon: Utensils, color: 'bg-amber-500' },
          { label: 'Volunteers', value: stats?.activeVolunteers || 0, icon: Users, color: 'bg-indigo-500' },
        ].map((stat, i) => (
          <div key={i} className="bg-white p-6 rounded-3xl border border-black/5 flex items-center gap-4 shadow-sm">
            <div className={`w-12 h-12 ${stat.color} rounded-2xl flex items-center justify-center text-white shadow-lg shadow-black/5`}>
              <stat.icon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-bold text-black/40 uppercase tracking-wider">{stat.label}</p>
              <p className="text-2xl font-bold">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-black/5 overflow-hidden shadow-sm">
            <div className="p-6 border-b border-black/5 flex items-center justify-between">
              <h2 className="font-bold flex items-center gap-2"><Users className="w-5 h-5 text-emerald-600" /> User Management</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-black/5 text-[10px] font-bold uppercase tracking-wider text-black/40">
                    <th className="px-6 py-4">User</th>
                    <th className="px-6 py-4">Role</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {users.map(u => (
                    <tr key={u.id} className="text-sm">
                      <td className="px-6 py-4">
                        <p className="font-bold">{u.name}</p>
                        <p className="text-xs text-black/40">{u.email}</p>
                      </td>
                      <td className="px-6 py-4 capitalize font-medium">{u.role}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase ${u.status === 'approved' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}>
                          {u.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {u.status === 'pending' && (
                          <button 
                            onClick={() => updateUserStatus(u.id, 'approved')}
                            className="text-emerald-600 font-bold hover:underline"
                          >
                            Approve
                          </button>
                        )}
                        {u.status === 'approved' && (
                          <button 
                            onClick={() => updateUserStatus(u.id, 'pending')}
                            className="text-red-600 font-bold hover:underline"
                          >
                            Suspend
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-black text-white p-8 rounded-3xl shadow-2xl relative overflow-hidden group">
            <div className="relative z-10">
              <div className="flex items-center gap-2 mb-4">
                <BrainCircuit className="w-6 h-6 text-emerald-400" />
                <h3 className="font-bold text-lg">AI Smart Insights</h3>
              </div>
              <p className="text-white/60 text-sm mb-6 leading-relaxed">
                Analyze donation patterns and predict high-demand areas using Gemini AI.
              </p>
              <button 
                onClick={generateAiInsights}
                disabled={loadingAi}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 rounded-xl font-bold transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loadingAi ? 'Analyzing...' : 'Generate Insights'}
              </button>
              
              {aiInsights && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-6 p-4 bg-white/10 rounded-2xl text-sm leading-relaxed border border-white/10"
                >
                  {aiInsights}
                </motion.div>
              )}
            </div>
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-600/20 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2" />
          </div>
        </div>
      </div>
    </div>
  );
};

const DashboardRouter = () => {
  const { user } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  if (!user) return <LoginPage />;

  return (
    <div className="min-h-screen bg-[#F8F9FA]">
      <Navbar onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)} />
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
      <main className="pt-16 lg:pl-64 min-h-screen">
        {user.role === 'donor' && <DonorDashboard />}
        {user.role === 'volunteer' && <VolunteerDashboard />}
        {user.role === 'admin' && <AdminDashboard />}
      </main>
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <DashboardRouter />
    </AuthProvider>
  );
}
