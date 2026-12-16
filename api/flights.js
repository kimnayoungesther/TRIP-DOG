export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const {
    origin = 'ICN',
    destination = 'KIX',
    date = '2027-04-12',
    allowed = ''
  } = req.query;

  const key = process.env.AMADEUS_KEY;
  const secret = process.env.AMADEUS_SECRET;
  const baseUrl = process.env.AMADEUS_ENV === 'production'
    ? 'https://api.amadeus.com'
    : 'https://test.api.amadeus.com';

  if (!key || !secret) {
    return res.status(200).json({
      ok: true,
      mode: 'demo',
      reason: 'AMADEUS_KEY / AMADEUS_SECRET 환경변수가 아직 설정되지 않았습니다.',
      flights: []
    });
  }

  try {
    const tokenRes = await fetch(`${baseUrl}/v1/security/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: key,
        client_secret: secret
      })
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      return res.status(502).json({ ok: false, error: 'Amadeus 인증 실패', detail: tokenData });
    }

    const params = new URLSearchParams({
      originLocationCode: origin,
      destinationLocationCode: destination,
      departureDate: date,
      adults: '1',
      currencyCode: 'KRW',
      nonStop: 'true',
      max: '20'
    });
    if (allowed) {
      params.set('includedAirlineCodes', allowed);
    }

    const flightRes = await fetch(`${baseUrl}/v2/shopping/flight-offers?${params.toString()}`, {
      headers: { Authorization: `Bearer ${tokenData.access_token}` }
    });
    const flightData = await flightRes.json();
    if (!flightRes.ok) {
      return res.status(502).json({ ok: false, error: 'Amadeus 조회 실패', detail: flightData });
    }

    const flights = (flightData.data || []).map(offer => {
      const seg = offer.itineraries?.[0]?.segments?.[0] || {};
      const carrier = seg.carrierCode || '';
      const number = seg.number || '';
      return {
        id: offer.id,
        carrier,
        flightNo: `${carrier}${number}`,
        origin: seg.departure?.iataCode || origin,
        destination: seg.arrival?.iataCode || destination,
        depTime: (seg.departure?.at || '').slice(11, 16),
        arrTime: (seg.arrival?.at || '').slice(11, 16),
        priceKrw: Math.round(parseFloat(offer.price?.total || '0'))
      };
    });

    return res.status(200).json({ ok: true, mode: 'live', flights });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
}
