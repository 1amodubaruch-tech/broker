import React from 'react';
import {
    MapPin,
    Navigation,
    Activity,
    ShieldCheck,
    Box,
    Zap,
    RefreshCw
} from 'lucide-react';

const Tracking = () => {
    // Mock tracking data
    const activeShipments = [
        {
            id: "BEX-TRK-9902",
            asset: "Hardware Wallet Ledger X",
            status: "In Transit",
            origin: "Lagos Hub",
            destination: "Abuja Terminal",
            progress: 65,
        }
    ];

    return (
        <div className="fade-in">
            <div className="bex-terminal-header mb-4">
                <div>
                    <h2 className="text-warning m-0">ASSET TRACKING</h2>
                    <span className="bex-live-tag">REAL-TIME TELEMETRY</span>
                </div>
                <button className="bex-exit-btn py-1 px-3 border-warning text-warning" style={{ fontSize: '12px' }}>
                    <RefreshCw size={14} className="me-2" /> RE-SYNC SATELLITE
                </button>
            </div>

            <div className="row g-4">
                {/* LEFT: Live Status & Progress */}
                <div className="col-lg-8">
                    {activeShipments.map((shipment) => (
                        <div key={shipment.id} className="bex-main-terminal mb-4">
                            <div className="d-flex justify-content-between align-items-start mb-4">
                                <div className="d-flex gap-3">
                                    <div className="p-3 bg-dark border border-warning rounded-3 text-warning">
                                        <Box size={24} />
                                    </div>
                                    <div>
                                        <h5 className="m-0">{shipment.asset}</h5>
                                        <div className="small text-muted font-monospace">{shipment.id}</div>
                                    </div>
                                </div>
                                <div className="text-end">
                                    <div className="text-success small fw-bold uppercase">
                                        <Zap size={14} className="me-1" /> {shipment.status}
                                    </div>
                                    <div className="small text-muted">ETA: 2 Hours</div>
                                </div>
                            </div>

                            {/* PROGRESS BAR */}
                            <div className="mb-4">
                                <div className="d-flex justify-content-between small mb-2">
                                    <span className="text-muted">{shipment.origin}</span>
                                    <span className="text-warning">{shipment.progress}% DEPLOYED</span>
                                    <span className="text-muted">{shipment.destination}</span>
                                </div>
                                <div className="progress bg-dark border border-secondary" style={{ height: '8px' }}>
                                    <div
                                        className="progress-bar bg-warning shadow-warning"
                                        style={{
                                            width: `${shipment.progress}%`,
                                            boxShadow: '0 0 10px var(--bex-gold)'
                                        }}
                                    ></div>
                                </div>
                            </div>

                            <div className="row g-3">
                                <div className="col-md-4">
                                    <div className="bex-stat-box p-2 text-center">
                                        <div className="bex-label">Signal</div>
                                        <div className="text-success small">Stable (99.9%)</div>
                                    </div>
                                </div>
                                <div className="col-md-4">
                                    <div className="bex-stat-box p-2 text-center">
                                        <div className="bex-label">Security</div>
                                        <div className="text-info small">Protocol 9.1 Active</div>
                                    </div>
                                </div>
                                <div className="col-md-4">
                                    <div className="bex-stat-box p-2 text-center">
                                        <div className="bex-label">Node</div>
                                        <div className="text-white small font-monospace">LGS-04</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}

                    {/* EMPTY STATE OR PREVIOUS LOGS */}
                    <div className="bex-main-terminal border-dashed opacity-50">
                        <div className="text-center py-4">
                            <Navigation size={32} className="text-muted mb-2" />
                            <p className="small text-muted m-0">No other active hardware deployments detected.</p>
                        </div>
                    </div>
                </div>

                {/* RIGHT: Live Protocol Log */}
                <div className="col-lg-4">
                    <div className="bex-main-terminal h-100">
                        <h5 className="mb-4 text-muted small uppercase d-flex align-items-center gap-2">
                            <Activity size={16} className="text-warning" /> Movement Log
                        </h5>

                        <div className="bex-log-container font-monospace" style={{ fontSize: '11px' }}>
                            <div className="mb-3 border-start border-warning ps-3">
                                <div className="text-warning">[14:20:01]</div>
                                <div className="text-white">Asset left Lagos Distribution Center.</div>
                            </div>
                            <div className="mb-3 border-start border-secondary ps-3">
                                <div className="text-muted">[12:45:10]</div>
                                <div className="text-white">Hardware verification successful.</div>
                            </div>
                            <div className="mb-3 border-start border-secondary ps-3">
                                <div className="text-muted">[09:00:44]</div>
                                <div className="text-white">Protocol 9.1 Encryption applied.</div>
                            </div>
                            <div className="mb-3 border-start border-secondary ps-3">
                                <div className="text-muted">[08:15:22]</div>
                                <div className="text-warning">VAULT RELEASE AUTHORIZED</div>
                            </div>
                        </div>

                        <div className="alert bg-black border-secondary mt-4 mb-0">
                            <div className="d-flex gap-2 align-items-center text-info small">
                                <ShieldCheck size={16} />
                                <span>Encrypted GPS Tracking Live</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Tracking;
