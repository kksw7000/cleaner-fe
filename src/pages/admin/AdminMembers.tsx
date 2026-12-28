import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getAdminMembers, setMemberSuspension } from '@/features/admin/AdminApi';
import Skeleton from '@/components/Skeleton';

const signupMethodLabels: Record<string, string> = {
  google: '구글',
  kakao: '카카오',
  naver: '네이버',
};

/** 회원 검색·페이지 이동과 정지 상태 변경을 실제 관리자 API에 연결합니다. */
export default function AdminMembers() {
  const client = useQueryClient();
  const [input, setInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(0);
  const query = useQuery({ queryKey: ['admin-members', page, keyword], queryFn: () => getAdminMembers(page, keyword) });
  const mutation = useMutation({ mutationFn: ({ id, suspended }: { id: number; suspended: boolean }) => setMemberSuspension(id, suspended), onSuccess: () => { void client.invalidateQueries({ queryKey: ['admin-members'] }); } });
  const data = query.data;
  return <div className="p-8"><div className="mb-6 flex items-center justify-between"><h1 className="text-2xl font-bold text-slate-900">회원 관리</h1><span className="text-sm text-slate-500">총 {data?.totalElements ?? 0}명</span></div>
    <form className="mb-6 flex max-w-lg gap-2" onSubmit={(event) => { event.preventDefault(); setPage(0); setKeyword(input.trim()); }}><label className="sr-only" htmlFor="member-search">이메일, 이름 또는 연락처 검색</label><input id="member-search" value={input} onChange={(event) => setInput(event.target.value)} className="min-w-0 w-full rounded-lg border border-slate-200 px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500" placeholder="이메일, 이름 또는 연락처 검색"/><button className="shrink-0 whitespace-nowrap rounded-lg bg-[#0B1F3A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500">검색</button></form>
    {query.isPending && <div role="status" aria-label="회원을 불러오는 중입니다" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">{Array.from({ length: 5 }, (_, index) => <div key={index} className="flex gap-4 border-b border-slate-100 py-3"><Skeleton className="h-4 w-20" /><Skeleton className="h-4 flex-1" /><Skeleton className="h-4 w-24" /></div>)}</div>}{query.isError && <p role="alert" className="py-12 text-center text-red-600">회원 목록을 불러오지 못했습니다.</p>}
    {data && <><div className="overflow-x-auto rounded-xl border border-slate-200 bg-white"><table className="w-full text-sm"><thead className="border-b border-slate-200 bg-slate-50"><tr>{['번호','이메일','닉네임','연락처','권한','상태','회원 유형','가입일',''].map((item) => <th key={item} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">{item}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{data.content.map((member) => <tr key={member.id} className="transition-colors hover:bg-slate-50"><td className="px-4 py-3">#{member.id}</td><td className="px-4 py-3">{member.email ?? '—'}</td><td className="px-4 py-3">{member.name}</td><td className="px-4 py-3">{member.phoneNumber ?? '—'}</td><td className="px-4 py-3"><span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${member.role === 'ADMIN' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-700'}`}>{member.role === 'ADMIN' ? '관리자' : '일반 회원'}</span></td><td className="px-4 py-3">{member.suspended ? '정지' : '정상'}</td><td className="px-4 py-3">{member.oauthProvider ? signupMethodLabels[member.oauthProvider.toLowerCase()] ?? member.oauthProvider : '이메일 가입'}</td><td className="px-4 py-3 whitespace-nowrap">{member.createdAt?.slice(0, 10) ?? '기록 없음'}</td><td className="px-4 py-3">{member.role !== 'ADMIN' && <button disabled={mutation.isPending} onClick={() => { const next = !member.suspended; if (confirm(`${member.name} 회원을 ${next ? '정지' : '정지 해제'}하시겠습니까?`)) mutation.mutate({ id: member.id, suspended: next }); }} className="rounded px-2 py-1 text-xs font-medium text-teal-700 transition-colors hover:bg-teal-50 hover:text-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700 disabled:opacity-50">{member.suspended ? '정지 해제' : '정지'}</button>}</td></tr>)}</tbody></table>{data.content.length === 0 && <p className="py-12 text-center text-sm text-slate-500">검색 결과가 없습니다.</p>}</div>
      {mutation.isError && <p role="alert" className="mt-3 text-sm text-red-600">회원 상태를 변경하지 못했습니다.</p>}{data.totalPages > 1 && <nav aria-label="회원 페이지" className="mt-6 flex items-center justify-center gap-4"><button disabled={data.first} onClick={() => setPage(page - 1)}>이전</button><span>{data.page + 1} / {data.totalPages}</span><button disabled={data.last} onClick={() => setPage(page + 1)}>다음</button></nav>}</>}
  </div>;
}
