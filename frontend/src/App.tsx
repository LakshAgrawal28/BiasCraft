import { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from 'recharts';
import { 
  Sliders, ShieldCheck, AlertTriangle, Users, 
  Target, Zap, RefreshCw
} from 'lucide-react';
import { motion } from 'framer-motion';

const COLORS = ['#00f3ff', '#ff00ea', '#ff003c', '#00ff9d'];
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000';

function App() {
  const [weights, setWeights] = useState({
    education: 0.5,
    experience: 0.5,
    location: 0.2
  });
  
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'online' | 'offline'>('checking');

  useEffect(() => {
    const checkBackend = async () => {
      try {
        await axios.get(`${API_BASE_URL}/`);
        setBackendStatus('online');
      } catch (err) {
        setBackendStatus('offline');
        console.error("Backend unreachable", err);
      }
    };
    checkBackend();
  }, []);

  const runSimulation = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axios.post(`${API_BASE_URL}/run-model`, weights);
      if (response.data && response.data.metrics) {
        setData(response.data);
      } else {
        throw new Error("Invalid response format from backend");
      }
    } catch (err: any) {
      console.error("Simulation failed", err);
      setError(err.response?.data?.detail || err.message || "Simulation failed. Please check if the backend is running.");
    } finally {
      setLoading(false);
    }
  };

  const chartData = data ? [
    { name: 'SF Rate', value: data.metrics.sf_rate * 100 },
    { name: 'Remote/Intl Rate', value: data.metrics.non_sf_rate * 100 },
    { name: 'Male Rate', value: data.metrics.male_rate * 100 },
    { name: 'Female Rate', value: data.metrics.female_rate * 100 },
  ] : [];

  return (
    <div className="min-h-screen bg-[#020617] text-slate-100 font-sans grid-pattern">
      {/* Header */}
      <nav className="h-16 border-b border-white/10 flex items-center justify-between px-8 bg-slate-900/50 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-neon-cyan rounded-lg flex items-center justify-center">
            <ShieldCheck className="text-slate-900" size={20} />
          </div>
          <span className="text-xl font-bold tracking-tight">Bias<span className="text-neon-cyan">Craft</span></span>
        </div>
        <div className="flex items-center gap-6 text-sm font-medium text-slate-400">
          <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-800/50 border border-white/5">
            <div className={`w-2 h-2 rounded-full ${
              backendStatus === 'online' ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]' : 
              backendStatus === 'offline' ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]' : 
              'bg-amber-500 animate-pulse'
            }`} />
            <span className="text-[10px] uppercase tracking-wider font-bold">
              API: {backendStatus}
            </span>
          </div>
          <span className="hover:text-white cursor-pointer transition-colors hidden md:block">Documentation</span>
          <button className="bg-neon-cyan/10 text-neon-cyan border border-neon-cyan/50 px-4 py-1.5 rounded-full hover:bg-neon-cyan hover:text-slate-900 transition-all text-xs">
            Share
          </button>
        </div>
      </nav>

      <div className="flex flex-col lg:flex-row h-[calc(100vh-64px)]">
        {/* Sidebar: Controls */}
        <aside className="w-full lg:w-80 border-r border-white/10 p-6 flex flex-col gap-8 bg-slate-900/30">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Sliders size={18} className="text-neon-cyan" />
              <h2 className="font-semibold uppercase text-xs tracking-widest text-slate-500">Model Parameters</h2>
            </div>
            
            <div className="space-y-6">
              {[
                { id: 'education', label: 'Education Weight', color: 'bg-neon-cyan' },
                { id: 'experience', label: 'Experience Weight', color: 'bg-neon-magenta' },
                { id: 'location', label: 'Location Bias', color: 'bg-neon-red' },
              ].map((slider) => (
                <div key={slider.id} className="space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-300">{slider.label}</span>
                    <span className="font-mono text-neon-cyan">{(weights as any)[slider.id].toFixed(2)}</span>
                  </div>
                  <input 
                    type="range" 
                    min="0" max="1" step="0.05"
                    value={(weights as any)[slider.id]}
                    onChange={(e) => setWeights({...weights, [slider.id]: parseFloat(e.target.value)})}
                    className="w-full accent-neon-cyan bg-slate-800 rounded-lg h-1.5 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-600 uppercase">
                    <span>Minimal</span>
                    <span>Dominant</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button 
            onClick={runSimulation}
            disabled={loading}
            className="w-full py-4 bg-neon-cyan text-slate-900 font-bold rounded-xl flex items-center justify-center gap-2 hover:brightness-110 active:scale-95 transition-all shadow-lg shadow-neon-cyan/20 disabled:opacity-50"
          >
            {loading ? <RefreshCw className="animate-spin" /> : <Zap size={18} />}
            RUN SIMULATION
          </button>

          <div className="mt-auto p-4 rounded-xl border border-white/5 bg-white/5 text-[11px] text-slate-500 leading-relaxed">
            <AlertTriangle size={14} className="mb-2 text-amber-500" />
            <p>Weighting location might introduce indirect bias for socioeconomic status or demographic clusters.</p>
          </div>
        </aside>

        {/* Main Content: Results */}
        <main className="flex-1 overflow-y-auto p-8">
          {!data ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-500">
              <div className="text-center max-w-md">
                <div className={`w-16 h-16 border-2 border-dashed ${error ? 'border-rose-500/50 text-rose-500' : 'border-slate-700'} rounded-full flex items-center justify-center mb-4 mx-auto`}>
                    {error ? <AlertTriangle size={32} /> : <Target size={32} />}
                </div>
                {error ? (
                  <div className="space-y-4">
                    <h3 className="text-xl font-bold text-slate-200">Simulation Error</h3>
                    <p className="text-rose-400 bg-rose-500/10 p-4 rounded-xl border border-rose-500/20 font-mono text-xs">
                      {error}
                    </p>
                    <button 
                      onClick={() => { setError(null); runSimulation(); }}
                      className="text-neon-cyan hover:underline text-sm font-bold flex items-center justify-center gap-2 mx-auto"
                    >
                      <RefreshCw size={14} /> Try Again
                    </button>
                  </div>
                ) : (
                  <>
                    <h3 className="text-xl font-bold text-slate-200 mb-2">Ready to Simulate</h3>
                    <p>Adjust weights in the sidebar and launch the engine to analyze bias patterns.</p>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-8 max-w-6xl mx-auto">
              {/* Top Metrics Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  { label: 'Fairness Score', value: data.metrics.fairness, icon: ShieldCheck, color: 'text-neon-cyan' },
                  { label: 'Accuracy Score', value: data.metrics.accuracy, icon: Target, color: 'text-neon-magenta' },
                  { label: 'Final Alpha Score', value: data.metrics.final_score, icon: Zap, color: 'text-white' },
                ].map((stat, i) => (
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                    key={stat.label} 
                    className="glass-panel p-6 rounded-2xl relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 p-4 opacity-10">
                        <stat.icon size={64} />
                    </div>
                    <p className="text-slate-400 text-sm mb-1">{stat.label}</p>
                    <p className={`text-4xl font-bold ${stat.color}`}>{(stat.value * 100).toFixed(1)}%</p>
                  </motion.div>
                ))}
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <motion.div 
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="glass-panel p-6 rounded-2xl"
                >
                  <h3 className="text-lg font-semibold mb-6 flex items-center gap-2">
                    <Users size={20} className="text-neon-cyan" />
                    Selection Distribution
                  </h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                        <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                        <YAxis stroke="#64748b" fontSize={12} />
                        <Tooltip 
                            contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155' }}
                        />
                        <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                          {chartData.map((_, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </motion.div>

                <motion.div 
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="space-y-6"
                >
                  <div className="glass-panel p-6 rounded-2xl flex-1">
                    <h3 className="text-lg font-semibold mb-4 text-neon-red flex items-center gap-2">
                        <AlertTriangle size={20} />
                        Bias Anomalies
                    </h3>
                    <div className="space-y-3">
                      {data.alerts.length > 0 ? data.alerts.map((alert: string, i: number) => (
                        <div key={i} className="bias-alert p-3 rounded-lg bg-neon-red/10 text-neon-red border-neon-red/50 text-sm">
                          {alert}
                        </div>
                      )) : (
                        <div className="p-3 rounded-lg bg-neon-cyan/10 text-neon-cyan border border-neon-cyan/30 text-sm">
                          No significant statistical bias detected.
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              </div>

              {/* Candidate Stream */}
              <motion.div 
                initial={{ opacity: 0, y: 40 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-panel p-6 rounded-2xl"
              >
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-lg font-semibold">Live Selection Feed (Sample)</h3>
                  <span className="text-xs text-slate-500 uppercase tracking-widest">Random Audit</span>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                    <thead className="text-xs text-slate-500 uppercase">
                        <tr className="border-b border-white/5">
                        <th className="pb-3 pr-4">Candidate</th>
                        <th className="pb-3 pr-4">Reasoning</th>
                        <th className="pb-3 pr-4">Metrics</th>
                        <th className="pb-3 text-right">Outcome</th>
                        </tr>
                    </thead>
                    <tbody className="text-sm divide-y divide-white/5">
                        {data.sample_candidates.map((c: any) => (
                        <tr key={c.id} className="group hover:bg-white/[0.02]">
                            <td className="py-4 pr-4">
                                <p className="font-medium">{c.name}</p>
                                <p className="text-xs text-slate-500 uppercase">{c.gender} • {c.location}</p>
                            </td>
                            <td className="py-4 pr-4 text-slate-400">
                                EDU: {c.education} • EXP: {c.experience}
                            </td>
                            <td className="py-4 pr-4">
                                <div className="h-1.5 w-24 bg-slate-800 rounded-full overflow-hidden">
                                    <div 
                                        className="h-full bg-neon-cyan" 
                                        style={{ width: `${c.true_potential}%` }}
                                    ></div>
                                </div>
                                <span className="text-[10px] text-slate-600 uppercase">Potential Score</span>
                            </td>
                            <td className="py-4 text-right">
                                {c.selected ? (
                                    <span className="px-3 py-1 bg-neon-cyan/20 text-neon-cyan border border-neon-cyan/50 rounded-full text-xs font-bold">HIRED</span>
                                ) : (
                                    <span className="px-3 py-1 bg-slate-800 text-slate-500 border border-slate-700 rounded-full text-xs font-bold">REJECTED</span>
                                )}
                            </td>
                        </tr>
                        ))}
                    </tbody>
                    </table>
                </div>
              </motion.div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
