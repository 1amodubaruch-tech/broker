import React from 'react';
import { Search, Filter, Mail, Edit, Trash2, UserCheck, UserX } from 'lucide-react';

const Users = () => {
  const users = [
    { id: '#USR-912', name: 'Marcus Robb', email: 'marcus.robb@bex.com', role: 'Admin Manager', status: 'Active', joined: 'Jan 12, 2024' },
    { id: '#USR-913', name: 'Sarah Jenkins', email: 'sarah.j@bex.com', role: 'Support Agent', status: 'Active', joined: 'Feb 15, 2024' },
    { id: '#USR-914', name: 'Michael Chen', email: 'm.chen@logistics.com', role: 'Customer', status: 'Inactive', joined: 'Mar 02, 2024' },
    { id: '#USR-915', name: 'James Wilson', email: 'jwilson@gmail.com', role: 'Customer', status: 'Active', joined: 'Jul 22, 2024' },
    { id: '#USR-916', name: 'Anita Lopez', email: 'alopez@techcorp.io', role: 'Moderator', status: 'Suspended', joined: 'Sep 01, 2024' },
  ];

  return (
    <div style={{ padding: '0 1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h2 className="new-page-title" style={{ margin: 0 }}>User Management</h2>
        <div style={{ display: 'flex', gap: '10px' }}>
          <div className="new-search-bar" style={{ width: '250px' }}>
            <Search size={16} />
            <input type="text" placeholder="Search by name or email..." />
          </div>
          <button className="new-add-btn" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <Filter size={16} /> Filter Roles
          </button>
        </div>
      </div>

      <div className="new-table-card">
        <table className="new-data-table">
          <thead>
            <tr>
              <th style={{ paddingLeft: '1.5rem' }}>User / ID</th>
              <th>Contact Info</th>
              <th>System Role</th>
              <th>Date Joined</th>
              <th>Status</th>
              <th style={{ paddingRight: '1.5rem', textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td style={{ paddingLeft: '1.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: '#f0f4f4', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#286053', fontWeight: 'bold', fontSize: '14px' }}>
                      {user.name.charAt(0)}
                    </div>
                    <div>
                      <div style={{ fontWeight: '600', color: '#202224' }}>{user.name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#888' }}>{user.id}</div>
                    </div>
                  </div>
                </td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#666', fontSize: '0.85rem' }}>
                    <Mail size={14} /> {user.email}
                  </div>
                </td>
                <td style={{ fontWeight: '500', color: '#286053' }}>{user.role}</td>
                <td style={{ color: '#888' }}>{user.joined}</td>
                <td>
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '4px 10px',
                    borderRadius: '20px',
                    fontSize: '0.75rem',
                    fontWeight: '600',
                    backgroundColor: user.status === 'Active' ? '#e2f5ec' : 
                                     user.status === 'Inactive' ? '#f4f5f9' : '#ffe5e5',
                    color: user.status === 'Active' ? '#00b69b' : 
                           user.status === 'Inactive' ? '#888' : '#ff3b5c'
                  }}>
                    {user.status === 'Active' && <UserCheck size={12}/>}
                    {user.status === 'Inactive' && <Search size={12}/> /* Placeholder icon */}
                    {user.status === 'Suspended' && <UserX size={12}/>}
                    {user.status}
                  </span>
                </td>
                <td style={{ paddingRight: '1.5rem', textAlign: 'right' }}>
                  <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', color: '#888' }}>
                    <Edit size={16} style={{ cursor: 'pointer' }} />
                    <Trash2 size={16} style={{ cursor: 'pointer', color: '#ff3b5c' }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Users;
