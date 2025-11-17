import { Routes, Route } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import NodesPage from './pages/NodesPage';
import AlertsPage from './pages/AlertsPage';
import FailoverPage from './pages/FailoverPage';
import PredictionsPage from './pages/PredictionsPage';
import Layout from './components/Layout';

function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/nodes" element={<NodesPage />} />
        <Route path="/alerts" element={<AlertsPage />} />
        <Route path="/failover" element={<FailoverPage />} />
        <Route path="/predictions" element={<PredictionsPage />} />
      </Routes>
    </Layout>
  );
}

export default App;
