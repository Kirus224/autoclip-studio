import React from 'react';
import { HashRouter as Router, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import Layout from './components/Layout';
import Overview from './pages/Overview';
import Sources from './pages/Sources';
import Ingests from './pages/Ingests';
import IngestDetails from './pages/IngestDetails';
import Clips from './pages/Clips';
import ClipDetails from './pages/ClipDetails';
import Review from './pages/Review';
import Publishing from './pages/Publishing';
import Studio from './pages/Studio';
import Settings from './pages/Settings';
import JobDetails from './pages/JobDetails';

const App: React.FC = () => {
  return (
    <Router>
      <Routes>
        <Route element={<Layout><Outlet /></Layout>}>
          <Route path="/" element={<Overview />} />
          <Route path="/sources" element={<Sources />} />
          <Route path="/ingests" element={<Ingests />} />
          <Route path="/ingests/:ingestId" element={<IngestDetails />} />
          <Route path="/clips" element={<Clips />} />
          <Route path="/clips/:clipId" element={<ClipDetails />} />
          <Route path="/review" element={<Review />} />
          <Route path="/publishing" element={<Publishing />} />
          <Route path="/studio" element={<Studio />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/jobs/:jobId" element={<JobDetails />} />
        </Route>
        {/* Redirect any unknown route to home */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
};

export default App;
