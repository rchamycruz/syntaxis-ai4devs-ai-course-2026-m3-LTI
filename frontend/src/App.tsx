import { useEffect, useState } from 'react';

type HealthStatus = 'loading' | 'ok' | 'error';

interface HealthResponse {
  status: string;
  db: string;
  timestamp: string;
}

function App() {
  const [status, setStatus] = useState<HealthStatus>('loading');
  const [details, setDetails] = useState<HealthResponse | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: HealthResponse) => {
        setDetails(data);
        setStatus(data.status === 'ok' ? 'ok' : 'error');
      })
      .catch(() => setStatus('error'));
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <h1>LTI ATS</h1>
        <p className="app-subtitle">Applicant Tracking System</p>
      </header>

      <main className="app-main">
        <section className="pipeline">
          <h2>Hiring Pipeline</h2>
          <ol className="pipeline-steps">
            <li>Job Creation</li>
            <li>Published on Job Boards</li>
            <li>Applications Received</li>
            <li>Applications Review</li>
            <li>Online Tests</li>
            <li>Interviews Scheduled</li>
            <li>Hired</li>
          </ol>
        </section>

        <section className="health">
          <h2>System Status</h2>
          <div className={`status-badge status-badge--${status}`}>
            <span className="status-dot" />
            <span>
              {status === 'loading' && 'Connecting to backend...'}
              {status === 'ok' && `Backend: online · DB: ${details?.db ?? 'connected'}`}
              {status === 'error' && 'Backend unreachable'}
            </span>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
