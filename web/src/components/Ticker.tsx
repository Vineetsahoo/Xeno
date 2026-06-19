const EVENTS = [
  { name: 'Priya S.',   event: 'clicked',   channel: 'WhatsApp', time: '2s ago' },
  { name: 'Rahul M.',   event: 'opened',    channel: 'SMS',      time: '5s ago' },
  { name: 'Ananya K.',  event: 'delivered', channel: 'RCS',      time: '8s ago' },
  { name: 'Vikram P.',  event: 'clicked',   channel: 'Email',    time: '13s ago' },
  { name: 'Sanya R.',   event: 'opened',    channel: 'WhatsApp', time: '19s ago' },
  { name: 'Arjun T.',   event: 'delivered', channel: 'SMS',      time: '24s ago' },
  { name: 'Kavya N.',   event: 'clicked',   channel: 'RCS',      time: '31s ago' },
  { name: 'Dev S.',     event: 'opened',    channel: 'Email',    time: '45s ago' },
  { name: 'Meera L.',   event: 'delivered', channel: 'WhatsApp', time: '52s ago' },
  { name: 'Rohan B.',   event: 'clicked',   channel: 'SMS',      time: '1m ago'  },
  { name: 'Tara V.',    event: 'opened',    channel: 'RCS',      time: '1m ago'  },
  { name: 'Kiran J.',   event: 'clicked',   channel: 'WhatsApp', time: '2m ago'  },
];

const EVENT_COLOR: Record<string, string> = {
  clicked:   '#bf5fff',
  opened:    '#f5a623',
  delivered: '#2ecc71',
};

export default function Ticker() {
  const items = [...EVENTS, ...EVENTS];

  return (
    <div className="ticker">
      <div className="ticker__badge">
        <span className="live-dot" />
        Live
      </div>
      <div className="ticker__track">
        <div className="ticker__inner">
          {items.map((e, i) => (
            <span key={i} className="ticker__item">
              <span className="ticker__name">{e.name}</span>
              <span
                className="ticker__event"
                style={{ color: EVENT_COLOR[e.event] ?? 'var(--fg2)' }}
              >
                {e.event}
              </span>
              <span className="ticker__meta">{e.channel}</span>
              <span className="ticker__meta">{e.time}</span>
              <span className="ticker__dot">◆</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}