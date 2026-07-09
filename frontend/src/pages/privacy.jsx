import React from 'react';
import { Shield, Lock, FileText, Database, Share2, AlertCircle } from 'lucide-react';
import './privacy.css';

const Privacy = () => {
  return (
    <div className="privacy-page-container">
      <div className="privacy-header">
        <h1>Privacy Policy</h1>
        <p>Last updated: July 2026</p>
      </div>

      <div className="privacy-content">
        <section className="privacy-section">
          <h2><Shield className="privacy-icon" /> Introduction</h2>
          <p>
            Welcome to BEX Broker ("we," "our," or "us"). We are committed to protecting your personal information and your right to privacy. 
            This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit our website and use our trading platform. 
            Please read this privacy policy carefully. If you do not agree with the terms of this privacy policy, please do not access the site.
          </p>
        </section>

        <section className="privacy-section">
          <h2><Database className="privacy-icon" /> Information We Collect</h2>
          <p>We collect information that you voluntarily provide to us when you register on the platform, express an interest in obtaining information about us or our products and services, or otherwise when you contact us.</p>
          <ul>
            <li><strong>Personal Data:</strong> Name, email address, contact data, passwords, and demographic information.</li>
            <li><strong>Financial Data:</strong> Data related to your payment method, trading history, and account balances.</li>
            <li><strong>KYC Data:</strong> Government-issued identification documents required for compliance with Anti-Money Laundering (AML) regulations.</li>
            <li><strong>Usage Data:</strong> Information about how you use our website, products, and services, collected automatically via cookies and tracking technologies.</li>
          </ul>
        </section>

        <section className="privacy-section">
          <h2><FileText className="privacy-icon" /> How We Use Your Information</h2>
          <p>We use personal information collected via our website for a variety of business purposes described below:</p>
          <ul>
            <li>To facilitate account creation and logon process.</li>
            <li>To manage user accounts and provide the requested services (e.g., executing trades, managing investments).</li>
            <li>To comply with legal and regulatory obligations, including AML and KYC requirements.</li>
            <li>To send administrative information to you, such as updates to our terms, conditions, and policies.</li>
            <li>To protect our Services from fraudulent activities and enhance security.</li>
          </ul>
        </section>

        <section className="privacy-section">
          <h2><Share2 className="privacy-icon" /> Information Sharing and Disclosure</h2>
          <p>We only share information with your consent, to comply with laws, to provide you with services, to protect your rights, or to fulfill business obligations. We may share your data with:</p>
          <ul>
            <li><strong>Third-Party Service Providers:</strong> Payment processors, data analysis firms, email delivery services, hosting services, and customer service providers.</li>
            <li><strong>Regulatory Authorities:</strong> When required by law or in response to legal process, including law enforcement agencies and financial regulators.</li>
            <li><strong>Business Transfers:</strong> In connection with, or during negotiations of, any merger, sale of company assets, financing, or acquisition.</li>
          </ul>
        </section>

        <section className="privacy-section">
          <h2><Lock className="privacy-icon" /> Data Security</h2>
          <p>
            We implement industry-standard administrative, technical, and physical security measures to protect your personal information. 
            This includes encryption of sensitive data (like financial details and passwords) during transmission and at rest, regular security audits, 
            and strict access controls for our employees. While we strive to use commercially acceptable means to protect your personal data, 
            we cannot guarantee its absolute security due to the inherent nature of the internet.
          </p>
        </section>

        <section className="privacy-section">
          <h2><AlertCircle className="privacy-icon" /> Your Privacy Rights</h2>
          <p>Depending on your location, you may have the following rights regarding your personal information:</p>
          <ul>
            <li>The right to access, update, or delete the information we have on you.</li>
            <li>The right of rectification if your information is inaccurate or incomplete.</li>
            <li>The right to object to our processing of your personal data.</li>
            <li>The right to request that we restrict the processing of your personal data.</li>
            <li>The right to data portability (receiving a copy of your personal data in a structured, machine-readable format).</li>
          </ul>
          <p>To exercise these rights, please contact our support team at bex@bexhangebroker.online.</p>
        </section>

        <section className="privacy-section">
          <h2>Changes to This Privacy Policy</h2>
          <p>
            We may update this privacy policy from time to time. The updated version will be indicated by an updated "Revised" date and the updated 
            version will be effective as soon as it is accessible. We encourage you to review this privacy policy frequently to be informed of how we are protecting your information.
          </p>
        </section>
      </div>
    </div>
  );
};

export default Privacy;
