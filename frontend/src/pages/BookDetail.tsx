import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Clock, Plus, Star, WifiOff, AlertCircle, RotateCcw } from 'lucide-react';
import api, { apiGet } from '../services/api';
import { ApiErrorInfo, getErrorStatus, getFriendlyApiError, isRequestCanceled } from '../lib/apiError';
import { Book } from '../types/book';
import BookCover from '../components/BookCover';
import { Skeleton } from '../components/ui/skeleton';

const STATUS_STYLES: Record<Book['status'], { label: string; className: string }> = {
  read: { label: 'Read', className: 'bg-green-100 text-green-700' },
  reading: { label: 'Reading', className: 'bg-blue-100 text-blue-700' },
  'want-to-read': { label: 'Want to Read', className: 'bg-gray-100 text-gray-700' },
};

const BookDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiErrorInfo | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [isAdding, setIsAdding] = useState(false);
  const [isAdded, setIsAdded] = useState(false);

  useEffect(() => {
    if (!id) {
      setError({
        title: 'Book not found',
        message: 'The requested book could not be found.',
        isUnavailable: false,
      });
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    const fetchBook = async () => {
      try {
        setLoading(true);
        setError(null);
        setIsAdded(false);

        const bookData = await apiGet<Book>(`/api/books/${id}`, {
          signal: controller.signal,
        });
        setBook(bookData);
      } catch (err) {
        if (isRequestCanceled(err, controller.signal)) {
          return;
        }
        if (getErrorStatus(err) === 404) {
          setError({
            title: 'Book not found',
            message: 'This book could not be found in the library.',
            isUnavailable: false,
          });
          return;
        }

        // Fallback to list endpoint if single-book route is unavailable (e.g. backend not restarted yet)
        try {
          const listData = await apiGet<Book[]>('/api/books', {
            signal: controller.signal,
          });
          const matchedBook = listData.find((item) => item.id === Number(id));
          if (matchedBook) {
            setBook(matchedBook);
          } else {
            setError({
              title: 'Book not found',
              message: 'This book could not be found in the library.',
              isUnavailable: false,
            });
          }
        } catch (fallbackErr) {
          if (isRequestCanceled(fallbackErr, controller.signal)) {
            return;
          }
          setError(getFriendlyApiError(fallbackErr, 'load book details'));
          console.error('Error fetching book detail:', err);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchBook();

    return () => {
      controller.abort();
    };
  }, [id, retryCount]);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/?tab=library&view=browse');
    }
  };

  const handleAddToLibrary = async () => {
    if (!book || isAdding) return;

    try {
      setIsAdding(true);
      setActionError(null);
      const response = await api.put<Book>(`/api/books/${book.id}`, {
        status: 'want-to-read',
      });
      setBook(response.data);
      setIsAdded(true);
    } catch (err) {
      console.error('Error adding book to library:', err);
      setActionError(getFriendlyApiError(err, 'add this book to your library').message);
    } finally {
      setIsAdding(false);
    }
  };

  const statusInfo = book ? STATUS_STYLES[book.status] : null;
  const alreadyInLibrary = book?.status === 'read' || book?.status === 'reading';

  return (
    <div className="min-h-screen bg-gray-50 max-w-md mx-auto">
      <header className="bg-white shadow-sm border-b border-gray-100 px-4 py-4">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Back to library"
            className="p-2 -ml-2 text-gray-600 hover:text-gray-800 transition-colors"
          >
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-xl font-bold text-gray-800">Book Details</h1>
        </div>
      </header>

      <main className="px-4 py-6">
        {loading && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 space-y-5">
            <div className="flex space-x-4">
              <Skeleton className="w-28 h-40 rounded-lg bg-gray-200 flex-shrink-0" />
              <div className="flex-1 space-y-3 py-1">
                <Skeleton className="h-5 w-24 rounded-full bg-gray-200" />
                <Skeleton className="h-6 w-4/5 bg-gray-200" />
                <Skeleton className="h-4 w-3/5 bg-gray-200" />
                <Skeleton className="h-6 w-20 rounded-full bg-gray-200" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-gray-100">
              <Skeleton className="h-14 rounded-xl bg-gray-200" />
              <Skeleton className="h-14 rounded-xl bg-gray-200" />
            </div>
            <Skeleton className="h-12 w-full rounded-xl bg-gray-200" />
          </div>
        )}

        {!loading && error && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-red-50 flex items-center justify-center">
              {error.isUnavailable ? (
                <WifiOff className="text-red-500" size={24} />
              ) : (
                <AlertCircle className="text-red-500" size={24} />
              )}
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-gray-800">{error.title}</h2>
              <p className="text-sm text-gray-500">{error.message}</p>
            </div>
            <div className="flex items-center justify-center space-x-3">
              {error.isUnavailable && (
                <button
                  type="button"
                  onClick={() => setRetryCount((prev) => prev + 1)}
                  className="inline-flex items-center space-x-2 px-4 py-2.5 bg-blue-500 text-white text-sm font-medium rounded-xl hover:bg-blue-600 transition-colors"
                >
                  <RotateCcw size={16} />
                  <span>Try again</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleBack}
                className={`inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium rounded-xl transition-colors ${
                  error.isUnavailable
                    ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    : 'bg-blue-500 text-white hover:bg-blue-600'
                }`}
              >
                Back to Browse
              </button>
            </div>
          </div>
        )}

        {!loading && !error && book && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 space-y-5">
            <div className="flex space-x-4">
              <BookCover
                src={book.cover}
                alt={book.title}
                className="w-28 h-40 bg-gradient-to-br from-purple-100 to-pink-100 rounded-lg flex-shrink-0"
                iconClassName="text-purple-500"
                iconSize={36}
              />

              <div className="flex-1 min-w-0 space-y-2">
                {statusInfo && (
                  <span
                    className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${statusInfo.className}`}
                  >
                    {statusInfo.label}
                  </span>
                )}
                <h2 className="text-xl font-bold text-gray-800 leading-snug">
                  {book.title}
                </h2>
                <p className="text-sm text-gray-600">{book.author}</p>
                {book.genre && (
                  <div>
                    <span className="inline-block text-xs bg-purple-100 text-purple-700 px-2.5 py-1 rounded-full font-medium">
                      {book.genre}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-4 border-t border-gray-100">
              <div className="bg-gray-50 rounded-xl p-3 flex items-center space-x-3">
                <Clock size={18} className="text-blue-500 flex-shrink-0" />
                <div>
                  <p className="text-xs text-gray-500">Pages</p>
                  <p className="text-sm font-semibold text-gray-800">{book.pages} pages</p>
                </div>
              </div>

              <div className="bg-gray-50 rounded-xl p-3 flex items-center space-x-3">
                <Star size={18} className="text-yellow-400 fill-yellow-400 flex-shrink-0" />
                <div>
                  <p className="text-xs text-gray-500">Rating</p>
                  <p className="text-sm font-semibold text-gray-800">{book.rating} / 5</p>
                </div>
              </div>
            </div>

            {actionError && (
              <div className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">
                {actionError}
              </div>
            )}

            {alreadyInLibrary ? (
              <div className="w-full py-3 px-4 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium flex items-center justify-center space-x-2">
                <Check size={18} className="text-green-600" />
                <span>In Your Library ({statusInfo?.label})</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleAddToLibrary}
                disabled={isAdding || isAdded}
                className={`w-full py-3 px-4 rounded-xl text-sm font-medium flex items-center justify-center space-x-2 transition-colors ${
                  isAdded
                    ? 'bg-green-500 text-white cursor-default'
                    : 'bg-blue-500 text-white hover:bg-blue-600 disabled:opacity-60'
                }`}
              >
                {isAdded ? (
                  <>
                    <Check size={18} />
                    <span>Added to Library</span>
                  </>
                ) : (
                  <>
                    <Plus size={18} />
                    <span>{isAdding ? 'Adding...' : 'Add to Library'}</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </main>
    </div>
  );
};

export default BookDetail;
