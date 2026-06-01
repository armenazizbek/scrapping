import React, { useState, useEffect } from 'react';
import ProviderSelection from './components/ProviderSelection';
import TotoDashboard from './components/TotoDashboard';
import SurebetsDashboard from './components/SurebetsDashboard';

function App() {
  const [selectedProvider, setSelectedProvider] = useState(null);
  const [view, setView] = useState('selection'); // 'selection' | 'dashboard' | 'surebets'
  const [surebetsProviders, setSurebetsProviders] = useState([]);

  // Initialize from URL on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const providerFromUrl = params.get('provider');
    const modeFromUrl = params.get('mode');
    
    if (providerFromUrl) {
      setSelectedProvider(providerFromUrl);
      setView('dashboard');
    } else if (modeFromUrl === 'surebets') {
      const providersParam = params.get('providers');
      if (providersParam) {
        setSurebetsProviders(providersParam.split(','));
        setView('surebets');
      }
    }
  }, []);

  const handleProviderSelect = (id) => {
    setSelectedProvider(id);
    setView('dashboard');
    const params = new URLSearchParams(window.location.search);
    params.set('provider', id);
    params.delete('mode');
    params.delete('providers');
    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.pushState(null, '', newUrl);
  };

  const handleFindSurebets = (providersList) => {
    setSurebetsProviders(providersList);
    setView('surebets');
    const params = new URLSearchParams(window.location.search);
    params.delete('provider');
    params.set('mode', 'surebets');
    params.set('providers', providersList.join(','));
    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.pushState(null, '', newUrl);
  };

  const handleBack = () => {
    // Clear URL and reset provider/view
    window.history.pushState(null, '', window.location.pathname);
    setSelectedProvider(null);
    setSurebetsProviders([]);
    setView('selection');
  };

  if (view === 'dashboard' && selectedProvider) {
    return <TotoDashboard providerId={selectedProvider} onBack={handleBack} />;
  }

  if (view === 'surebets' && surebetsProviders.length >= 2) {
    return <SurebetsDashboard selectedProviders={surebetsProviders} onBack={handleBack} />;
  }

  return (
    <ProviderSelection 
      onSelect={handleProviderSelect} 
      onFindSurebets={handleFindSurebets} 
    />
  );
}

export default App;
