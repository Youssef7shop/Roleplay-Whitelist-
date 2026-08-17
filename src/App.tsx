import { useEffect, useState, createContext, useContext } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from './lib/firebase.ts';
import { Loader2, LogOut, CheckCircle, XCircle, Clock, FileText, User } from 'lucide-react';

// --- Types ---
type UserData = {
  id: string;
  googleId: string;
  email: string;
  displayName: string;
  role: string;
};

type WhitelistRequest = {
  id: string;
  userId: string;
  ign: string;
  ingameAge: number;
  realAge: number | null;
  role: string;
  backstory: string;
  reason: string;
  roleplayScenario: string;
  roleSpecificAnswers: any;
  status: 'pending' | 'accepted' | 'rejected';
  rejectionReason: string | null;
  whitelistId: string | null;
  submittedAt: string;
  user?: UserData;
};

// --- Auth Context ---
const AuthContext = createContext<{
  user: UserData | null;
  loading: boolean;
  token: string | null;
  request: WhitelistRequest | null;
  refreshData: () => Promise<void>;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}>({ user: null, loading: true, token: null, request: null, refreshData: async () => {}, login: async () => {}, logout: async () => {} });

const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<UserData | null>(null);
  const [request, setRequest] = useState<WhitelistRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);

  const fetchUserData = async (currentToken: string) => {
    try {
      const res = await fetch('/api/me', {
        headers: { Authorization: `Bearer ${currentToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        setRequest(data.request);
      } else if (res.status === 404) {
        // User not synced yet, try syncing
        const syncRes = await fetch('/api/auth/sync', {
          method: 'POST',
          headers: { Authorization: `Bearer ${currentToken}` }
        });
        if (syncRes.ok) {
          const syncData = await syncRes.json();
          setUser(syncData);
          setRequest(null);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const t = await firebaseUser.getIdToken();
        setToken(t);
        await fetchUserData(t);
      } else {
        setUser(null);
        setRequest(null);
        setToken(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  const login = async () => {
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const t = await result.user.getIdToken();
      setToken(t);
      setLoading(true);
      await fetchUserData(t);
      setLoading(false);
    } catch (e: any) {
      console.error("Login failed", e);
      if (e.code === 'auth/popup-blocked') {
        alert('Popup was blocked by your browser. Please allow popups for this site and try again.');
      } else if (e.code === 'auth/cancelled-popup-request' || e.code === 'auth/popup-closed-by-user' || e.message?.includes('Pending promise was never set')) {
        // Safe to ignore or alert.
      } else {
        alert('Login failed. Please try again.');
      }
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const refreshData = async () => {
    if (token) await fetchUserData(token);
  };

  return (
    <AuthContext.Provider value={{ user, loading, token, request, login, logout, refreshData }}>
      {children}
    </AuthContext.Provider>
  );
};

const AppLayout = ({ children }: { children: React.ReactNode }) => {
  const { user, logout } = useContext(AuthContext);
  return (
    <div className="h-screen w-full bg-[#050508] text-gray-200 flex flex-col font-sans overflow-hidden">
      <nav className="h-16 border-b border-white/10 bg-[#0a0a0f] px-6 flex items-center justify-between shadow-2xl relative z-10 flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-orange-600 rounded-lg flex items-center justify-center shadow-[0_0_20px_rgba(234,88,12,0.4)]">
            <span className="font-black text-white text-xl italic">R</span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs uppercase tracking-widest text-orange-500 font-bold">Management System</span>
            <span className="text-lg font-semibold tracking-tight hidden sm:block">
              OASIS ROLEPLAY <span className="text-white/30 font-light">|</span> WHITELIST
            </span>
          </div>
        </div>
        {user && (
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-sm font-medium">{user.displayName}</span>
              <span className="text-[10px] text-orange-400 uppercase tracking-tighter font-bold">{user.role}</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full border-2 border-orange-600/50 p-0.5 shadow-[0_0_10px_rgba(234,88,12,0.2)]">
                <div className="w-full h-full rounded-full bg-gradient-to-tr from-gray-800 to-gray-600 flex items-center justify-center text-xs font-bold text-white overflow-hidden">
                  {user.displayName.charAt(0).toUpperCase()}
                </div>
              </div>
              <button onClick={logout} className="text-gray-500 hover:text-orange-500 transition-colors p-2">
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </nav>
      <main className="flex-1 overflow-auto bg-gradient-to-b from-[#0a0a0f] to-[#050508] relative">
        {children}
      </main>
    </div>
  );
};

// --- Pages ---
const Landing = () => {
  const { user, login } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate('/status');
    }
  }, [user, navigate]);

  return (
    <div className="min-h-full flex flex-col items-center justify-center p-4">
      <div className="max-w-md w-full bg-white/5 border border-white/10 p-8 rounded-2xl shadow-xl text-center space-y-6">
        <div className="w-16 h-16 bg-orange-600 rounded-2xl flex items-center justify-center mx-auto shadow-[0_0_30px_rgba(234,88,12,0.5)] mb-2">
          <span className="font-black text-white text-3xl italic">R</span>
        </div>
        <h1 className="text-3xl font-black tracking-tighter uppercase text-white">Roleplay Whitelist</h1>
        <p className="text-gray-400 text-sm">
          Welcome to the city! Please log in with Google to apply for the whitelist.
        </p>
        <button 
          onClick={login}
          className="w-full bg-orange-600 text-white py-4 px-4 flex items-center justify-center gap-3 font-bold rounded-lg shadow-[0_0_15px_rgba(234,88,12,0.5)] hover:bg-orange-500 transition-colors uppercase tracking-widest text-xs mt-4"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5 bg-white rounded-full p-0.5" alt="Google" />
          Sign in with Google
        </button>
      </div>
    </div>
  );
};

const FormPage = () => {
  const { user, token, refreshData, request } = useContext(AuthContext);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState('citizen');

  useEffect(() => {
    if (request) navigate('/status');
  }, [request, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const formData = new FormData(e.target as HTMLFormElement);
    const data = {
      ign: formData.get('ign'),
      ingameAge: formData.get('ingameAge'),
      realAge: formData.get('realAge'),
      role: formData.get('role'),
      backstory: formData.get('backstory'),
      reason: formData.get('reason'),
      roleplayScenario: formData.get('roleplayScenario'),
      rulesAccepted: formData.get('rulesAccepted') === 'on',
      roleSpecificAnswers: {
        question1: formData.get('q1'),
        question2: formData.get('q2'),
        question3: formData.get('q3'),
      }
    };

    try {
      const res = await fetch('/api/whitelist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(data)
      });
      if (res.ok) {
        await refreshData();
        navigate('/status');
      } else {
        alert("Submission failed. Make sure all required fields are filled and rules are accepted.");
      }
    } catch (e) {
      console.error(e);
      alert("An error occurred");
    }
    setLoading(false);
  };

  return (
    <div className="min-h-full p-6 lg:p-12 pb-20">
      <div className="max-w-3xl mx-auto space-y-8">
        <div>
          <h1 className="text-4xl font-black text-white tracking-tighter uppercase">Whitelist Application</h1>
          <p className="text-gray-400 mt-2 text-sm">Fill out your character's details carefully.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 bg-white/5 border border-white/10 p-6 sm:p-8 rounded-xl shadow-inner">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">In-Game Name (IGN) *</label>
              <input required name="ign" type="text" className="w-full bg-[#050508] border border-white/10 rounded-md py-2.5 px-4 text-sm focus:outline-none focus:border-orange-500/50 transition-colors text-gray-300" placeholder="John Doe" />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">In-Game Age *</label>
              <input required name="ingameAge" type="number" min="18" max="100" className="w-full bg-[#050508] border border-white/10 rounded-md py-2.5 px-4 text-sm focus:outline-none focus:border-orange-500/50 transition-colors text-gray-300" placeholder="25" />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">Real Age (Optional)</label>
              <input name="realAge" type="number" className="w-full bg-[#050508] border border-white/10 rounded-md py-2.5 px-4 text-sm focus:outline-none focus:border-orange-500/50 transition-colors text-gray-300" placeholder="18" />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">Character Role *</label>
              <select 
                name="role" 
                value={role} 
                onChange={(e) => setRole(e.target.value)}
                className="w-full bg-[#050508] border border-white/10 rounded-md py-2.5 px-4 text-sm focus:outline-none focus:border-orange-500/50 transition-colors text-gray-300"
              >
                <option value="citizen">Citizen (مواطن عادي)</option>
                <option value="police">Police (بوليسي)</option>
                <option value="ems">EMS/Doctor (طبيب)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">Character Backstory (قصة الشخصية) *</label>
            <textarea required name="backstory" rows={4} minLength={150} className="w-full bg-[#050508] border border-white/10 rounded-md py-3 px-4 text-sm focus:outline-none focus:border-orange-500/50 transition-colors text-gray-300" placeholder="Minimum 150 words..." />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">Why did you choose this role? *</label>
            <textarea required name="reason" rows={2} className="w-full bg-[#050508] border border-white/10 rounded-md py-3 px-4 text-sm focus:outline-none focus:border-orange-500/50 transition-colors text-gray-300" />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">Roleplay Scenario: How would you react if held at gunpoint? *</label>
            <textarea required name="roleplayScenario" rows={3} className="w-full bg-[#050508] border border-white/10 rounded-md py-3 px-4 text-sm focus:outline-none focus:border-orange-500/50 transition-colors text-gray-300" />
          </div>

          <div className="pt-6 border-t border-white/10 space-y-4">
            <h3 className="text-sm font-bold text-orange-400 uppercase tracking-widest flex items-center gap-2">
              <span className="w-1 h-4 bg-orange-600 rounded-full"></span> Role-Specific Questions
            </h3>
            {role === 'citizen' && (
              <>
                <div className="space-y-2"><label className="text-[10px] text-gray-500 uppercase tracking-widest">What is your desired job in the city?</label><input name="q1" className="w-full bg-[#050508] border border-white/10 rounded-md py-2.5 px-4 text-sm focus:outline-none focus:border-orange-500/50 transition-colors text-gray-300" required /></div>
                <div className="space-y-2"><label className="text-[10px] text-gray-500 uppercase tracking-widest">What are your character's long-term goals?</label><input name="q2" className="w-full bg-[#050508] border border-white/10 rounded-md py-2.5 px-4 text-sm focus:outline-none focus:border-orange-500/50 transition-colors text-gray-300" required /></div>
              </>
            )}
            {role === 'police' && (
              <>
                <div className="space-y-2"><label className="text-[10px] text-gray-500 uppercase tracking-widest">How much RP experience do you have?</label><input name="q1" className="w-full bg-[#050508] border border-white/10 rounded-md py-2.5 px-4 text-sm focus:outline-none focus:border-orange-500/50 transition-colors text-gray-300" required /></div>
                <div className="space-y-2"><label className="text-[10px] text-gray-500 uppercase tracking-widest">How do you handle an uncooperative suspect?</label><textarea name="q2" rows={2} className="w-full bg-[#050508] border border-white/10 rounded-md py-3 px-4 text-sm focus:outline-none focus:border-orange-500/50 transition-colors text-gray-300" required /></div>
              </>
            )}
            {role === 'ems' && (
              <>
                <div className="space-y-2"><label className="text-[10px] text-gray-500 uppercase tracking-widest">Where did you learn medicine?</label><input name="q1" className="w-full bg-[#050508] border border-white/10 rounded-md py-2.5 px-4 text-sm focus:outline-none focus:border-orange-500/50 transition-colors text-gray-300" required /></div>
                <div className="space-y-2"><label className="text-[10px] text-gray-500 uppercase tracking-widest">What do you do if you lack equipment for an emergency?</label><textarea name="q2" rows={2} className="w-full bg-[#050508] border border-white/10 rounded-md py-3 px-4 text-sm focus:outline-none focus:border-orange-500/50 transition-colors text-gray-300" required /></div>
              </>
            )}
          </div>

          <div className="flex items-start gap-3 pt-4">
            <input type="checkbox" id="rules" name="rulesAccepted" required className="mt-0.5 w-4 h-4 accent-orange-600 bg-[#050508] border-white/20 rounded" />
            <label htmlFor="rules" className="text-xs text-gray-400 italic">I confirm that I have read and agree to the server rules.</label>
          </div>

          <button disabled={loading} type="submit" className="w-full bg-orange-600 text-white py-4 rounded-lg font-bold uppercase text-xs shadow-[0_0_15px_rgba(234,88,12,0.5)] hover:bg-orange-500 transition-all disabled:opacity-50 flex items-center justify-center gap-2 tracking-widest mt-4">
            {loading ? <Loader2 className="animate-spin w-4 h-4" /> : "Submit Application"}
          </button>
        </form>
      </div>
    </div>
  );
};

const StatusPage = () => {
  const { request, user, logout } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    if (!request) navigate('/apply');
  }, [request, navigate]);

  if (!request) return null;

  return (
    <div className="min-h-full flex flex-col items-center justify-center p-4 relative">
      <div className="absolute top-6 right-6 flex gap-4 z-10">
        {user?.role === 'admin' && (
          <button onClick={() => navigate('/admin')} className="px-6 py-2 bg-orange-600/20 border border-orange-600/50 text-orange-500 rounded font-bold uppercase text-xs hover:bg-orange-600/40 transition-all">Admin Dashboard</button>
        )}
      </div>

      <div className="max-w-md w-full bg-white/5 border border-white/10 p-8 rounded-2xl shadow-inner text-center space-y-6">
        <h1 className="text-2xl font-black uppercase tracking-widest text-white">Application Status</h1>
        
        <div className="py-8 flex flex-col items-center gap-4">
          {request.status === 'pending' && (
            <>
              <Clock className="w-20 h-20 text-orange-500 animate-pulse drop-shadow-[0_0_15px_rgba(234,88,12,0.5)]" />
              <p className="text-xl font-black uppercase tracking-widest text-orange-500">Under Review</p>
              <p className="text-gray-400 text-sm">Your application is currently being reviewed by our staff. Please be patient.</p>
            </>
          )}
          {request.status === 'accepted' && (
            <>
              <CheckCircle className="w-20 h-20 text-green-500 drop-shadow-[0_0_15px_rgba(34,197,94,0.5)]" />
              <p className="text-xl font-black uppercase tracking-widest text-green-500">Accepted</p>
              <div className="bg-[#050508] p-4 rounded-xl border border-white/10 w-full mt-4">
                <p className="text-[10px] uppercase font-bold tracking-widest text-gray-500 mb-1">Your Whitelist ID</p>
                <p className="font-mono text-2xl font-bold text-white tracking-widest">{request.whitelistId}</p>
              </div>
            </>
          )}
          {request.status === 'rejected' && (
            <>
              <XCircle className="w-20 h-20 text-red-500 drop-shadow-[0_0_15px_rgba(239,68,68,0.5)]" />
              <p className="text-xl font-black uppercase tracking-widest text-red-500">Rejected</p>
              {request.rejectionReason && (
                <div className="bg-red-600/10 text-red-400 p-4 rounded-xl border border-red-600/20 text-sm w-full mt-2 text-left italic">
                  <span className="font-bold not-italic">Reason:</span> {request.rejectionReason}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const AdminDashboard = () => {
  const { token, user, logout } = useContext(AuthContext);
  const [requests, setRequests] = useState<WhitelistRequest[]>([]);
  const navigate = useNavigate();
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    if (user?.role !== 'admin') {
      navigate('/');
      return;
    }
    fetch('/api/admin/whitelist', { headers: { Authorization: `Bearer ${token}` }})
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) {
          setRequests(data);
        } else {
          console.error("Failed to fetch requests", data);
          setRequests([]);
        }
      })
      .catch(console.error);
  }, [token, user, navigate]);

  const filtered = requests.filter(r => filter === 'all' ? true : r.status === filter);

  return (
    <div className="min-h-full p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <div className="flex justify-between items-end border-b border-white/5 pb-6">
          <h1 className="text-4xl font-black text-white tracking-tighter uppercase">Admin Dashboard</h1>
          <div className="flex gap-4 items-center">
            <select value={filter} onChange={e => setFilter(e.target.value)} className="bg-[#050508] border border-white/10 rounded-md py-2.5 px-4 text-sm focus:outline-none focus:border-orange-500/50 transition-colors text-gray-300">
              <option value="all">All Requests</option>
              <option value="pending">Pending</option>
              <option value="accepted">Accepted</option>
              <option value="rejected">Rejected</option>
            </select>
            <button onClick={() => navigate('/')} className="px-6 py-2.5 bg-white/5 border border-white/10 text-gray-300 rounded font-bold uppercase text-xs hover:bg-white/10 transition-all">Go Back</button>
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-xl overflow-hidden shadow-inner">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#0a0a0f] border-b border-white/10 text-gray-500 uppercase tracking-widest text-[10px] font-bold">
              <tr>
                <th className="p-4 font-medium">Player</th>
                <th className="p-4 font-medium">Role</th>
                <th className="p-4 font-medium">Date</th>
                <th className="p-4 font-medium">Status</th>
                <th className="p-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.map(req => (
                <tr key={req.id} className="hover:bg-white/5 transition-colors cursor-pointer group" onClick={() => navigate(`/admin/request/${req.id}`)}>
                  <td className="p-4">
                    <div className="font-bold text-gray-300">{req.ign}</div>
                    <div className="text-gray-500 text-[11px] uppercase tracking-widest">{req.user?.displayName}</div>
                  </td>
                  <td className="p-4 text-gray-400 capitalize">{req.role}</td>
                  <td className="p-4 text-gray-400">{new Date(req.submittedAt).toLocaleDateString()}</td>
                  <td className="p-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-widest ${
                      req.status === 'pending' ? 'bg-orange-600/20 text-orange-400' :
                      req.status === 'accepted' ? 'bg-green-600/20 text-green-400' :
                      'bg-red-600/20 text-red-400'
                    }`}>
                      {req.status}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <button className="text-orange-500 hover:text-orange-400 font-bold uppercase tracking-widest text-[10px] transition-colors group-hover:underline">Review &rarr;</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="p-12 text-center text-gray-500 flex flex-col items-center">
              <FileText className="w-12 h-12 mb-4 opacity-20" />
              <p className="uppercase tracking-widest text-[10px] font-bold">No requests found.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const AdminDossier = () => {
  const { id } = window.location.pathname.split('/').pop() || { id: '' };
  const { token, user } = useContext(AuthContext);
  const [req, setReq] = useState<WhitelistRequest | null>(null);
  const navigate = useNavigate();
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    if (user?.role !== 'admin') {
      navigate('/');
      return;
    }
    fetch('/api/admin/whitelist', { headers: { Authorization: `Bearer ${token}` }})
      .then(r => r.json())
      .then((data: WhitelistRequest[]) => setReq(data.find(r => r.id === id) || null))
      .catch(console.error);
  }, [id, token, user, navigate]);

  const handleAction = async (status: 'accepted' | 'rejected') => {
    if (status === 'rejected' && !rejectReason) return alert("Must provide reason for rejection");
    if (!confirm(`Are you sure you want to ${status} this application?`)) return;

    try {
      await fetch(`/api/admin/whitelist/${id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status, rejectionReason: rejectReason })
      });
      navigate('/admin');
    } catch (e) {
      console.error(e);
    }
  };

  if (!req) return <div className="min-h-full flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-orange-600" /></div>;

  return (
    <div className="min-h-full p-6 lg:p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex justify-between items-end border-b border-white/5 pb-6">
          <div>
            <button onClick={() => navigate('/admin')} className="text-gray-500 hover:text-orange-500 transition-colors mb-2 text-[10px] uppercase tracking-widest font-bold flex items-center gap-1">&larr; Back to Dashboard</button>
            <h1 className="text-4xl font-black text-white tracking-tighter uppercase">{req.ign} <span className="text-white/20 ml-2">#{req.id.substring(0, 4)}</span></h1>
            <div className="flex items-center gap-4 mt-2">
              <span className="flex items-center gap-2 text-sm text-gray-400"><Clock className="w-4 h-4" /> Submitted {new Date(req.submittedAt).toLocaleDateString()}</span>
              <span className={`flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded ${
                  req.status === 'pending' ? 'bg-orange-600/20 text-orange-400' :
                  req.status === 'accepted' ? 'bg-green-600/20 text-green-400' :
                  'bg-red-600/20 text-red-400'
              }`}>{req.status} - {req.role}</span>
            </div>
          </div>
          {req.status === 'pending' && (
            <div className="flex gap-3">
              <button onClick={() => handleAction('rejected')} className="px-6 py-2 bg-red-600/20 border border-red-600/50 text-red-500 rounded font-bold uppercase text-xs hover:bg-red-600/40 transition-all">Reject Application</button>
              <button onClick={() => handleAction('accepted')} className="px-8 py-2 bg-orange-600 text-white rounded font-bold uppercase text-xs shadow-[0_0_15px_rgba(234,88,12,0.5)] hover:bg-orange-500 transition-all">Accept Applicant</button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-white/5 rounded-lg p-5 border border-white/10 shadow-inner">
            <label className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">In-Game Age</label>
            <div className="text-xl font-bold text-white">{req.ingameAge} Years</div>
          </div>
          <div className="bg-white/5 rounded-lg p-5 border border-white/10 shadow-inner">
            <label className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">Real Age</label>
            <div className="text-xl font-bold text-white">{req.realAge ? `${req.realAge} Years` : 'N/A'}</div>
          </div>
          <div className="bg-white/5 rounded-lg p-5 border border-white/10 shadow-inner">
            <label className="text-[10px] text-gray-500 uppercase font-bold tracking-widest">Role</label>
            <div className="text-xl font-bold text-white capitalize">{req.role}</div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="p-6 bg-white/5 rounded-xl border border-white/10 shadow-inner">
            <h3 className="text-sm font-bold text-orange-400 uppercase tracking-widest mb-4 flex items-center gap-2">
              <span className="w-1 h-4 bg-orange-600 rounded-full"></span> Character Backstory
            </h3>
            <p className="text-gray-300 leading-relaxed text-sm whitespace-pre-wrap">{req.backstory}</p>
          </div>
          
          <div className="p-6 bg-white/5 rounded-xl border border-white/10 shadow-inner">
            <h3 className="text-sm font-bold text-orange-400 uppercase tracking-widest mb-4 flex items-center gap-2">
              <span className="w-1 h-4 bg-orange-600 rounded-full"></span> Roleplay Scenarios
            </h3>
            <div className="space-y-4">
              <div className="border-l border-white/10 pl-4 py-1">
                <label className="text-[11px] text-gray-500 italic block mb-1">Why did you choose this role?</label>
                <p className="text-gray-300 text-sm italic">"{req.reason}"</p>
              </div>
              <div className="border-l border-white/10 pl-4 py-1">
                <label className="text-[11px] text-gray-500 italic block mb-1">Reaction if held at gunpoint?</label>
                <p className="text-gray-300 text-sm italic">"{req.roleplayScenario}"</p>
              </div>
            </div>
          </div>
          
          <div className="p-6 bg-white/5 rounded-xl border border-white/10 shadow-inner">
            <h3 className="text-sm font-bold text-orange-400 uppercase tracking-widest mb-4 flex items-center gap-2">
              <span className="w-1 h-4 bg-orange-600 rounded-full"></span> Role-Specific Answers
            </h3>
            <div className="space-y-4">
              {Object.entries(req.roleSpecificAnswers || {}).map(([key, val]) => val ? (
                <div key={key} className="border-l border-white/10 pl-4 py-1">
                  <label className="text-[11px] text-gray-500 italic block mb-1">Answer {key.replace('question', '')}</label>
                  <p className="text-gray-300 text-sm italic">"{String(val)}"</p>
                </div>
              ) : null)}
            </div>
          </div>
          
          {req.status === 'pending' && (
            <div className="flex flex-col gap-4 p-6 bg-white/5 rounded-xl border border-white/10 shadow-inner">
              <label className="text-[11px] text-gray-500 uppercase font-bold tracking-widest">Rejection Reason (If rejecting)</label>
              <textarea 
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
                placeholder="Write reason for rejection to send to player..." 
                className="bg-[#050508] border border-white/10 rounded-lg p-4 text-sm h-24 focus:outline-none focus:border-orange-500/30 text-gray-300"
              ></textarea>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const AuthGuard = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useContext(AuthContext);
  if (loading) return <div className="min-h-full flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-orange-600" /></div>;
  if (!user) return <Navigate to="/" />;
  return <>{children}</>;
};

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppLayout>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/apply" element={<AuthGuard><FormPage /></AuthGuard>} />
            <Route path="/status" element={<AuthGuard><StatusPage /></AuthGuard>} />
            <Route path="/admin" element={<AuthGuard><AdminDashboard /></AuthGuard>} />
            <Route path="/admin/request/:id" element={<AuthGuard><AdminDossier /></AuthGuard>} />
          </Routes>
        </AppLayout>
      </BrowserRouter>
    </AuthProvider>
  );
}
