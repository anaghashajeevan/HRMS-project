import { useState } from 'react';
import { ArrowRight, ShieldCheck, Users } from 'lucide-react';
import { AxiosError } from 'axios';
import { Navigate, useLocation } from 'react-router-dom';
import { authApi } from '../api/auth';

export default function NexusOneLaunchPage() {
  const location = useLocation();
  // Some enterprise scanners force a desktop CSS viewport. screen dimensions
  // still reflect the physical handheld display, so use them as a fallback.
  const isNarrowHandheld = Math.min(window.screen.width, window.screen.height) <= 800;
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState('');

  // NexusOne returns its authorization code to the registered /hrms/login
  // URL. Route that callback into the component which exchanges the code for
  // an HRMS session; otherwise the launch screen would simply ignore it.
  if (new URLSearchParams(location.search).has('code')) {
    return <Navigate to={`/sso/callback${location.search}`} replace />;
  }

  const continueWithNexusOne = async () => {
    setError('');
    setIsConnecting(true);
    try {
      const { authorize_url } = await authApi.nexusAuthorize();
      window.location.replace(authorize_url);
    } catch (requestError) {
      const axiosError = requestError as AxiosError<{ detail?: string }>;
      setError(axiosError.response?.data?.detail || 'NexusOne sign-in is unavailable. Please try again.');
      setIsConnecting(false);
    }
  };

  return (
    <main className={`nexus-launch-page${isNarrowHandheld ? ' nexus-handheld' : ''}`}>
      <section className="nexus-launch-story">
        <div className="nexus-grid" />
        <div className="nexus-story-content">
          <div className="nexus-eyebrow"><span /> PEOPLE OPERATIONS</div>
          <h1>From people<br />to progress.</h1>
          <p>One connected workspace for your entire workforce.</p>
        </div>
        <div className="nexus-workflow" aria-hidden="true">
          <div className="nexus-line nexus-line-one" /><div className="nexus-line nexus-line-two" />
          <div className="nexus-node nexus-node-one"><b>01</b><span>PEOPLE</span></div>
          <div className="nexus-node nexus-node-two"><b>02</b><span>ATTENDANCE</span></div>
          <div className="nexus-node nexus-node-three"><b>03</b><span>PERFORMANCE</span></div>
          <div className="nexus-node nexus-node-four"><b>04</b><span>PAYROLL</span></div>
          <div className="nexus-node nexus-node-five"><b>05</b><span>GROWTH</span></div>
        </div>
      </section>

      <section className="nexus-launch-panel">
        <div className="nexus-signin-card">
          <div className="nexus-brand"><span className="nexus-brand-icon"><Users size={20} /></span><span>HRMS<br /><small>Human Resource Management</small></span></div>
          <h2>Welcome back</h2>
          <p>Sign in to your workforce.</p>
          <button type="button" onClick={continueWithNexusOne} disabled={isConnecting}>
            <ShieldCheck size={18} />
            {isConnecting ? 'Connecting to NexusOne…' : 'Sign in with NexusOne'}
            {!isConnecting && <ArrowRight size={18} />}
          </button>
          {error && <p className="nexus-launch-error">{error}</p>}
          <div className="nexus-help">Use your NexusOne account. Contact your HR administrator if you need access.</div>
        </div>
        <p className="nexus-copyright">© {new Date().getFullYear()} HRMS Portal</p>
      </section>
    </main>
  );
}
