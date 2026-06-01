import React, { useState, useEffect } from 'react';
import ProviderSelection from './components/ProviderSelection';
import TotoDashboard from './components/TotoDashboard';

function App() {
  const [selectedProvider, setSelectedProvider] = useState(null);

  // Initialize from URL on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const providerFromUrl = params.get('provider');
    if (providerFromUrl) {
      setSelectedProvider(providerFromUrl);
    }
  }, []);

  const handleProviderSelect = (id) => {
    setSelectedProvider(id);
    const params = new URLSearchParams(window.location.search);
    if (id) {
      params.set('provider', id);
    } else {
      params.delete('provider');
    }
    const newUrl = `${window.location.pathname}${params.toString() ? '?' + params.toString() : ''}`;
    window.history.pushState(null, '', newUrl);
  };

  const handleBack = () => {
    // Clear URL and reset provider
    window.history.pushState(null, '', window.location.pathname);
    setSelectedProvider(null);
  };

  if (selectedProvider) {
    return <TotoDashboard providerId={selectedProvider} onBack={handleBack} />;
  }

  return <ProviderSelection onSelect={handleProviderSelect} />;
}

export default App;
