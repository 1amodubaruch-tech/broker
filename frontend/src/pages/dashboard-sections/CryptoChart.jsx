import React, { useState, useEffect } from 'react';

const PAIRS = [
  { label: 'BTC/USDT', symbol: 'BINANCE:BTCUSDT' },
  { label: 'ETH/USDT', symbol: 'BINANCE:ETHUSDT' },
  { label: 'BNB/USDT', symbol: 'BINANCE:BNBUSDT' },
  { label: 'XRP/USDT', symbol: 'BINANCE:XRPUSDT' },
  { label: 'SOL/USDT', symbol: 'BINANCE:SOLUSDT' },
  { label: 'ADA/USDT', symbol: 'BINANCE:ADAUSDT' },
];

const CryptoChart = ({ searchQuery, onPairSelect }) => {
  const [activePair, setActivePair] = useState(PAIRS[0]);

  useEffect(() => {
    if (searchQuery) {
      let label = searchQuery.toUpperCase().trim();
      let symbol = label;

      // Handle common formats like "BTC/USD" or "BTC/USDT"
      if (symbol.includes('/')) {
        const parts = symbol.split('/');
        const asset = parts[0].trim();
        const fiat = parts[1].trim();

        const commonStocks = ['AAPL', 'TSLA', 'NVDA', 'MSFT', 'AMZN', 'GOOGL', 'META', 'NFLX', 'AMD', 'BABA', 'V', 'TSMC'];
        const commonForex = ['EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'NZD', 'CHF'];

        if (commonStocks.includes(asset)) {
          symbol = `NASDAQ:${asset}`;
        } else if (commonForex.includes(asset)) {
          symbol = `FX:${asset}${fiat}`;
        } else {
          // Default to Crypto for everything else
          // Most global crypto tickers are found on Binance or similar
          symbol = `BINANCE:${asset}${fiat}`;
        }
      } else {
        // Fallback for simple strings
        symbol = `BINANCE:${symbol}USDT`;
      }

      setActivePair({
        label: label,
        symbol: symbol
      });
    }
  }, [searchQuery]);

  const src = `https://www.tradingview.com/widgetembed/?frameElementId=tradingview_chart&symbol=${activePair.symbol}&interval=1&hidesidetoolbar=0&hidetoptoolbar=0&symboledit=1&saveimage=1&toolbarbg=f4f7f9&studies=[]&theme=light&style=1&timezone=Etc%2FUTC&withdateranges=1&showpopupbutton=1&studies_overrides={}&overrides={}&enabled_features=[]&disabled_features=[]&locale=en&utm_source=broker-app&utm_medium=widget&utm_campaign=chart`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, height: '100%' }}>
      {/* CURRENCY PAIR SWITCHER */}
      <div style={{
        display: 'flex',
        gap: '8px',
        marginBottom: '14px',
        flexWrap: 'wrap',
      }}>
        {PAIRS.map((pair) => (
          <button
            key={pair.symbol}
            onClick={() => {
              setActivePair(pair);
              if (onPairSelect) onPairSelect(pair.label);
            }}
            style={{
              padding: '6px 14px',
              borderRadius: '8px',
              border: 'none',
              cursor: 'pointer',
              fontWeight: activePair.symbol === pair.symbol ? '700' : '500',
              fontSize: '0.8rem',
              background: activePair.symbol === pair.symbol ? '#286053' : '#f0f4f4',
              color: activePair.symbol === pair.symbol ? '#ffffff' : '#555',
              transition: 'all 0.2s ease',
              letterSpacing: '0.3px',
            }}
          >
            {pair.label}
          </button>
        ))}
      </div>

      {/* TRADINGVIEW CHART */}
      <div style={{ flex: 1, borderRadius: '12px', overflow: 'hidden', minHeight: '400px' }}>
        <iframe
          key={activePair.symbol} /* Force remount on pair change */
          src={src}
          title={`${activePair.label} Chart`}
          width="100%"
          height="100%"
          style={{ border: 'none', display: 'block', minHeight: '400px' }}
          allow="fullscreen"
        />
      </div>
    </div>
  );
};

export default CryptoChart;
