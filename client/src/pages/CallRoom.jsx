import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { Alert, Loading } from '../components/ui';
import JitsiFrame from '../components/JitsiFrame';
import { Video } from 'lucide-react';

// Cuộc gọi video trong một cuộc trò chuyện (1-1 hoặc nhóm)
export default function CallRoom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api.get(`/chat/conversations/${id}/call`)
      .then(({ data }) => !cancelled && setInfo(data))
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => { cancelled = true; };
  }, [id]);

  const onClose = useCallback(() => navigate(`/chat?c=${id}`), [navigate, id]);

  if (error) {
    return (
      <div className="mx-auto max-w-xl">
        <Alert>{error}</Alert>
        <Link to={`/chat?c=${id}`} className="btn-outline">← Về cuộc trò chuyện</Link>
      </div>
    );
  }
  if (!info) return <Loading text="Đang kết nối cuộc gọi..." />;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link to={`/chat?c=${id}`} className="text-sm link">← Về cuộc trò chuyện</Link>
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight"><Video className="h-5 w-5 text-brand-600" /> Cuộc gọi với {info.title}</h1>
        </div>
        <a className="btn-outline" href={`https://${info.domain}/${info.roomName}`} target="_blank" rel="noreferrer">
          Mở trong tab mới ↗
        </a>
      </div>
      <JitsiFrame
        domain={info.domain}
        roomName={info.roomName}
        subject={`Cuộc gọi: ${info.title}`}
        user={info.user}
        onClose={onClose}
        className="h-[78vh]"
      />
    </div>
  );
}
