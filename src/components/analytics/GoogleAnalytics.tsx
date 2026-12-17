'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import { EVENTO_CONSENTIMENTO, lerConsentimento } from '@/lib/consentimento-cookies';

// Só carrega o Google Analytics depois de o utilizador aceitar (T12).
export function GoogleAnalytics() {
  const measurementId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const [aceite, setAceite] = useState(false);

  useEffect(() => {
    const atualizar = () => setAceite(lerConsentimento() === 'aceite');
    atualizar();
    window.addEventListener(EVENTO_CONSENTIMENTO, atualizar);
    return () => window.removeEventListener(EVENTO_CONSENTIMENTO, atualizar);
  }, []);

  if (!measurementId || !aceite) {
    return null;
  }

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
        strategy="afterInteractive"
      />
      <Script id="google-analytics" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${measurementId}');
        `}
      </Script>
    </>
  );
}
