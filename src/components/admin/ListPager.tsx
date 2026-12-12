import Pagination from '../ui/Pagination';

// The same "from-to of total" pager under every long admin list.
export default function ListPager({ paged, label, noun }: { paged: any; label: string; noun: string }) {
  return <Pagination always page={paged.page} pages={paged.pages} onPage={paged.setPage} label={label} total={paged.total} from={paged.from} to={paged.to} noun={noun} />;
}
