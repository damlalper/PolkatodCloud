import { Link } from 'react-router-dom';

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <nav className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-bold text-polkadot-pink">SFNS</h1>
              <div className="ml-10 flex items-baseline space-x-4">
                <Link to="/" className="px-3 py-2 rounded-md hover:bg-gray-700">Dashboard</Link>
                <Link to="/nodes" className="px-3 py-2 rounded-md hover:bg-gray-700">Nodes</Link>
                <Link to="/alerts" className="px-3 py-2 rounded-md hover:bg-gray-700">Alerts</Link>
                <Link to="/failover" className="px-3 py-2 rounded-md hover:bg-gray-700">Failover</Link>
                <Link to="/predictions" className="px-3 py-2 rounded-md hover:bg-gray-700">Predictions</Link>
              </div>
            </div>
          </div>
        </div>
      </nav>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}
