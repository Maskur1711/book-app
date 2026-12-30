import { Search, Filter, Plus, X, Loader2, BookOpen, WifiOff, AlertCircle, RotateCcw } from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { apiGet } from '../services/api';
import { useDebounce } from '../hooks/useDebounce';
import { ApiErrorInfo, getFriendlyApiError, isRequestCanceled } from '../lib/apiError';
import { Book } from '../types/book';
import BookCard from './BookCard';
import { Skeleton } from './ui/skeleton';

const SEARCH_DEBOUNCE_MS = 400;
const SEARCH_SKELETON_COUNT = 4;

const BookSearchSkeleton = () => (
  <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4">
    <div className="flex space-x-3">
      <Skeleton className="w-16 h-20 rounded-lg bg-gray-200 flex-shrink-0" />
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <Skeleton className="h-5 w-3/5 bg-gray-200" />
          <Skeleton className="h-6 w-14 rounded-full bg-gray-200 flex-shrink-0" />
        </div>
        <Skeleton className="h-4 w-2/5 bg-gray-200" />
        <div className="flex items-center justify-between pt-1">
          <Skeleton className="h-6 w-16 rounded-full bg-gray-200" />
          <Skeleton className="h-4 w-10 bg-gray-200" />
        </div>
      </div>
    </div>
  </div>
);

const extractGenres = (items: Book[]): string[] =>
  items
    .map((book) => book.genre)
    .filter((genre): genre is string => Boolean(genre));

const BrowseLibrary = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get('search') || '');
  const [selectedGenre, setSelectedGenre] = useState(() => searchParams.get('genre') || 'all');
  const [showGenreFilter, setShowGenreFilter] = useState(true);
  const [books, setBooks] = useState<Book[]>([]);
  const [genres, setGenres] = useState<string[]>(['all']);
  const [loading, setLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<ApiErrorInfo | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const hasLoadedRef = useRef(false);
  const hasLoadedAllGenresRef = useRef(false);

  const trimmedSearch = searchTerm.trim();
  const debouncedSearchTerm = useDebounce(trimmedSearch, SEARCH_DEBOUNCE_MS);
  const isDebouncing = trimmedSearch !== debouncedSearchTerm;
  const isSearchLoading = isSearching || isDebouncing;

  // Keep search and genre filter synced in URL so state persists across navigation
  useEffect(() => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (debouncedSearchTerm) {
          next.set('search', debouncedSearchTerm);
        } else {
          next.delete('search');
        }
        if (selectedGenre !== 'all') {
          next.set('genre', selectedGenre);
        } else {
          next.delete('genre');
        }
        return next.toString() === prev.toString() ? prev : next;
      },
      { replace: true }
    );
  }, [debouncedSearchTerm, selectedGenre, setSearchParams]);

  // Fetch books from the backend using debounced search query and selected genre
  useEffect(() => {
    const controller = new AbortController();

    const fetchBooks = async () => {
      try {
        if (!hasLoadedRef.current) {
          setLoading(true);
        } else {
          setIsSearching(true);
        }

        const params: Record<string, string> = {};
        if (debouncedSearchTerm) {
          params.search = debouncedSearchTerm;
        }
        if (selectedGenre !== 'all') {
          params.genre = selectedGenre;
        }

        const hasActiveFilters = Object.keys(params).length > 0;
        const [booksData, allBooks] = await Promise.all([
          apiGet<Book[]>('/api/books', {
            params: hasActiveFilters ? params : undefined,
            signal: controller.signal,
          }),
          hasActiveFilters && !hasLoadedAllGenresRef.current
            ? apiGet<Book[]>('/api/books', { signal: controller.signal })
            : Promise.resolve<Book[] | null>(null),
        ]);

        setBooks(booksData);

        const genreSource = allBooks ?? (!hasActiveFilters ? booksData : null);
        if (genreSource) {
          setGenres(['all', ...new Set<string>(extractGenres(genreSource))]);
          hasLoadedAllGenresRef.current = true;
        } else {
          const incomingGenres = extractGenres(booksData);
          setGenres((prevGenres) => [
            'all',
            ...new Set<string>([...prevGenres.filter((g) => g !== 'all'), ...incomingGenres]),
          ]);
        }

        setError(null);
        hasLoadedRef.current = true;
      } catch (err) {
        if (isRequestCanceled(err, controller.signal)) {
          return;
        }
        setError(getFriendlyApiError(err, 'load books'));
        console.error('Error fetching books:', err);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setIsSearching(false);
        }
      }
    };

    fetchBooks();

    return () => {
      controller.abort();
    };
  }, [debouncedSearchTerm, selectedGenre, retryCount]);

  // Filter books based on debounced search term (title/author) and selected genre
  const normalizedQuery = debouncedSearchTerm.toLowerCase();
  const normalizedGenre = selectedGenre.toLowerCase();
  const filteredBooks = books.filter((book) => {
    const matchesSearch =
      !normalizedQuery ||
      book.title.toLowerCase().includes(normalizedQuery) ||
      book.author.toLowerCase().includes(normalizedQuery);
    const matchesGenre =
      normalizedGenre === 'all' || book.genre.toLowerCase() === normalizedGenre;
    return matchesSearch && matchesGenre;
  });

  // Handle adding a book to library
  const handleAddBook = async (bookId: number) => {
    try {
      await api.put(`/api/books/${bookId}`, {
        status: 'want-to-read'
      });
      // Update local state
      setBooks(books.map(book => 
        book.id === bookId 
          ? { ...book, status: 'want-to-read' }
          : book
      ));
      setError(null);
    } catch (err) {
      console.error('Error adding book:', err);
      setError(getFriendlyApiError(err, 'add this book to your library'));
    }
  };

  if (loading) {
    return (
      <div className="flex-1 min-h-0 flex flex-col gap-4" aria-busy="true" aria-label="Loading library books">
        <div className="flex-shrink-0 space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold text-gray-800">Browse Library</h2>
            <Skeleton className="h-9 w-9 rounded-lg bg-gray-200" />
          </div>

          <Skeleton className="h-12 w-full rounded-xl bg-gray-200" />

          <div className="flex space-x-2 overflow-hidden pb-2">
            <Skeleton className="h-9 w-24 rounded-full bg-gray-200 flex-shrink-0" />
            <Skeleton className="h-9 w-20 rounded-full bg-gray-200 flex-shrink-0" />
            <Skeleton className="h-9 w-20 rounded-full bg-gray-200 flex-shrink-0" />
            <Skeleton className="h-9 w-24 rounded-full bg-gray-200 flex-shrink-0" />
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto pb-24 space-y-4 scrollbar-hover">
          <Skeleton className="h-5 w-28 bg-gray-200" />

          <div className="space-y-3">
            {Array.from({ length: SEARCH_SKELETON_COUNT }).map((_, index) => (
              <BookSearchSkeleton key={index} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error && !hasLoadedRef.current) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-8 px-4 text-center">
        <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-red-50 flex items-center justify-center">
          {error.isUnavailable ? (
            <WifiOff className="text-red-500" size={24} />
          ) : (
            <AlertCircle className="text-red-500" size={24} />
          )}
        </div>
        <h3 className="text-base font-semibold text-gray-800 mb-1">
          {error.title}
        </h3>
        <p className="text-sm text-gray-500 mb-5 max-w-xs">
          {error.message}
        </p>
        <button
          type="button"
          onClick={() => setRetryCount((prev) => prev + 1)}
          className="inline-flex items-center space-x-2 px-4 py-2 bg-blue-500 text-white text-sm font-medium rounded-xl hover:bg-blue-600 transition-colors"
        >
          <RotateCcw size={16} />
          <span>Try again</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4">
      <div className="flex-shrink-0 space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-bold text-gray-800">Browse Library</h2>
          <button
            type="button"
            onClick={() => setShowGenreFilter((prev) => !prev)}
            aria-label="Toggle genre filters"
            aria-expanded={showGenreFilter}
            className={`relative p-2 rounded-lg transition-colors ${
              showGenreFilter || selectedGenre !== 'all'
                ? 'text-blue-600 bg-blue-50 hover:bg-blue-100'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            <Filter size={20} />
            {selectedGenre !== 'all' && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-blue-600 rounded-full" />
            )}
          </button>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3 top-3.5 text-gray-400" size={20} />
          <input
            type="text"
            placeholder="Search books or authors..."
            aria-label="Search books by title or author"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-16 py-3 bg-gray-100 rounded-xl border-none focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {isSearchLoading && (
            <Loader2
              className="absolute right-9 top-3.5 text-blue-500 animate-spin"
              size={18}
              aria-label="Searching"
            />
          )}
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              aria-label="Clear search"
              className="absolute right-3 top-3.5 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {error && (
          <div className="flex items-start justify-between gap-3 text-sm text-red-700 bg-red-50 border border-red-100 px-3 py-2.5 rounded-xl">
            <div className="flex items-start space-x-2">
              {error.isUnavailable ? (
                <WifiOff className="text-red-500 flex-shrink-0 mt-0.5" size={16} />
              ) : (
                <AlertCircle className="text-red-500 flex-shrink-0 mt-0.5" size={16} />
              )}
              <span>{error.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setRetryCount((prev) => prev + 1)}
              className="text-xs font-semibold text-red-700 hover:text-red-800 underline flex-shrink-0 mt-0.5"
            >
              Retry
            </button>
          </div>
        )}

        {/* Genre Filter */}
        {showGenreFilter && (
          <div className="flex space-x-2 overflow-x-auto pb-2 scrollbar-hover" role="group" aria-label="Filter by genre">
            {genres.map((genre) => (
              <button
                key={genre}
                type="button"
                onClick={() => setSelectedGenre(genre)}
                aria-pressed={selectedGenre === genre}
                className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                  selectedGenre === genre
                    ? 'bg-blue-500 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {genre === 'all' ? 'All Genres' : genre}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Scrollable Results Area */}
      <div className="flex-1 min-h-0 overflow-y-auto pb-24 -mx-1 px-1 flex flex-col gap-3 scrollbar-hover">
        {/* Results Count */}
        {isSearchLoading ? (
          <Skeleton className="h-5 w-28 bg-gray-200 flex-shrink-0" />
        ) : (
          <p className="text-sm text-gray-600 flex-shrink-0">
            {filteredBooks.length} book{filteredBooks.length !== 1 ? 's' : ''} found
          </p>
        )}

        {/* Books Grid */}
        {isSearchLoading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading search results">
            {Array.from({ length: SEARCH_SKELETON_COUNT }).map((_, index) => (
              <BookSearchSkeleton key={index} />
            ))}
          </div>
        ) : filteredBooks.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center py-6 px-4 text-center">
            <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-gray-200/60 flex items-center justify-center">
              {debouncedSearchTerm ? (
                <Search className="text-gray-400" size={24} />
              ) : (
                <BookOpen className="text-gray-400" size={24} />
              )}
            </div>
            <h3 className="text-base font-semibold text-gray-800 mb-1">
              {debouncedSearchTerm
                ? 'No results found'
                : selectedGenre !== 'all'
                  ? 'No books in this genre'
                  : 'No books available'}
            </h3>
            <p className="text-sm text-gray-500 mb-5">
              {debouncedSearchTerm && selectedGenre !== 'all'
                ? `No books match "${debouncedSearchTerm}" in ${selectedGenre}.`
                : debouncedSearchTerm
                  ? `We couldn't find any books matching "${debouncedSearchTerm}".`
                  : selectedGenre !== 'all'
                    ? `No books found in the ${selectedGenre} genre.`
                    : 'The library catalog is currently empty.'}
            </p>
            {(searchTerm || selectedGenre !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setSelectedGenre('all');
                }}
                className="inline-flex items-center justify-center px-4 py-2 bg-blue-500 text-white text-sm font-medium rounded-xl hover:bg-blue-600 transition-colors"
              >
                {debouncedSearchTerm && selectedGenre !== 'all'
                  ? 'Reset search & filter'
                  : debouncedSearchTerm
                    ? 'Clear search'
                    : 'Show all genres'}
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredBooks.map((book) => (
              <div key={book.id} className="relative">
                <Link to={`/books/${book.id}`} className="block">
                  <BookCard book={book} variant="discover" />
                </Link>
                {book.status === 'want-to-read' ? (
                  <button 
                    type="button"
                    aria-label={`Add ${book.title} to library`}
                    className="absolute top-4 right-4 bg-green-500 text-white p-2 rounded-full hover:bg-green-600 transition-colors shadow-lg"
                    onClick={() => handleAddBook(book.id)}
                  >
                    <Plus size={16} />
                  </button>
                ) : (
                  <div className="absolute top-4 right-4 bg-gray-100 text-gray-600 px-3 py-1 rounded-full text-sm pointer-events-none">
                    {book.status}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default BrowseLibrary;
