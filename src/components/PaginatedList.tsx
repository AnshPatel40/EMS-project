import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginatedListProps<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  renderItem: (item: T, index: number) => React.ReactNode;
}

export function PaginatedList<T>({ items, page, pageSize, total, onPageChange, renderItem }: PaginatedListProps<T>) {
  const totalPages = Math.ceil(total / pageSize);
  if (totalPages <= 1 && items.length === 0) return null;

  return (
    <>
      {items.map((item, index) => renderItem(item, index))}
      {totalPages > 1 && (
        <tr>
          <td colSpan={999} style={{ padding: '0.75rem 1rem', borderBottom: 'none' }}>
            <div className="pagination-bar">
              <button
                className="pagination-btn"
                disabled={page === 1}
                onClick={() => onPageChange(page - 1)}
              >
                <ChevronLeft size={16} />
                Prev
              </button>

              <div className="pagination-pages">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                  <button
                    key={p}
                    className={`pagination-page${p === page ? ' active' : ''}`}
                    onClick={() => onPageChange(p)}
                  >
                    {p}
                  </button>
                ))}
              </div>

              <button
                className="pagination-btn"
                disabled={page === totalPages}
                onClick={() => onPageChange(page + 1)}
              >
                Next
                <ChevronRight size={16} />
              </button>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
