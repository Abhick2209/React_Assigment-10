import React, { useState, useEffect } from 'react';
import './App.css';
import {
  Film,
  Search,
  Heart,
  Star,
  X,
  Loader2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Clock,
  Award
} from 'lucide-react';

// Replace with your activated OMDb API key from https://www.omdbapi.com/apikey.aspx
const OMDB_API_KEY = 'dbe701a1';
const BASE_URL = 'https://www.omdbapi.com/';
const FAVORITES_STORAGE_KEY = 'cinepulse_favorites_v1';

// Custom Debounce Hook for Search Optimization
function useDebounce(value, delay = 500) {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}

export default function App() {
  // Navigation Tab: 'search' | 'favorites'
  const [activeTab, setActiveTab] = useState('search');

  // Search & Filter States
  const [searchInput, setSearchInput] = useState('Batman');
  const [typeFilter, setTypeFilter] = useState(''); // '' | 'movie' | 'series' | 'episode'
  const [yearFilter, setYearFilter] = useState('');
  const [page, setPage] = useState(1);

  // Debounced values (waits 500ms after user stops typing before firing API call)
  const debouncedQuery = useDebounce(searchInput, 500);
  const debouncedYear = useDebounce(yearFilter, 500);

  // API Results & Status States
  const [movies, setMovies] = useState([]);
  const [totalResults, setTotalResults] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Selected Movie Details Modal State
  const [selectedMovieId, setSelectedMovieId] = useState(null);
  const [movieDetails, setMovieDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');

  // Favorites State (Persisted in localStorage)
  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem(FAVORITES_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favorites));
    } catch (e) {
      console.error('Failed to save favorites:', e);
    }
  }, [favorites]);

  // Reset to Page 1 whenever search query, type, or year changes
  useEffect(() => {
    setPage(1);
  }, [debouncedQuery, typeFilter, debouncedYear]);

  // Fetch Movie Search Results from OMDb API (with AbortController to cancel stale requests)
  useEffect(() => {
    const query = debouncedQuery.trim();
    if (!query) {
      setMovies([]);
      setTotalResults(0);
      setError('');
      return;
    }

    if (OMDB_API_KEY === 'YOUR_OMDB_API_KEY') {
      setError('Please replace YOUR_OMDB_API_KEY in src/App.jsx with your free OMDb API key.');
      return;
    }

    const controller = new AbortController();

    const fetchMovies = async () => {
      setLoading(true);
      setError('');

      try {
        const params = new URLSearchParams({
          apikey: OMDB_API_KEY,
          s: query,
          page: String(page)
        });

        if (typeFilter) params.append('type', typeFilter);
        if (debouncedYear.trim()) params.append('y', debouncedYear.trim());

        const res = await fetch(`${BASE_URL}?${params.toString()}`, {
          signal: controller.signal
        });

        if (!res.ok) {
          throw new Error(`HTTP error! Status: ${res.status}`);
        }

        const data = await res.json();

        if (data.Response === 'True') {
          // Deduplicate occasional duplicate imdbIDs returned by OMDb
          const uniqueMap = new Map();
          data.Search.forEach((item) => uniqueMap.set(item.imdbID, item));
          setMovies(Array.from(uniqueMap.values()));
          setTotalResults(Number(data.totalResults) || 0);
        } else {
          setMovies([]);
          setTotalResults(0);
          setError(data.Error || 'No movies found.');
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError('Failed to connect to OMDb API. Check your internet connection or API key.');
          setMovies([]);
          setTotalResults(0);
        }
      } finally {
        setLoading(false);
      }
    };

    fetchMovies();

    return () => controller.abort();
  }, [debouncedQuery, typeFilter, debouncedYear, page]);

  // Fetch Full Movie Details & Ratings when a card is clicked
  useEffect(() => {
    if (!selectedMovieId) {
      setMovieDetails(null);
      return;
    }

    const controller = new AbortController();

    const fetchMovieDetails = async () => {
      setDetailsLoading(true);
      setDetailsError('');

      try {
        const params = new URLSearchParams({
          apikey: OMDB_API_KEY,
          i: selectedMovieId,
          plot: 'full'
        });

        const res = await fetch(`${BASE_URL}?${params.toString()}`, {
          signal: controller.signal
        });
        const data = await res.json();

        if (data.Response === 'True') {
          setMovieDetails(data);
        } else {
          setDetailsError(data.Error || 'Unable to load movie details.');
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          setDetailsError('Network error while loading movie details.');
        }
      } finally {
        setDetailsLoading(false);
      }
    };

    fetchMovieDetails();

    return () => controller.abort();
  }, [selectedMovieId]);

  // Favorites Handlers
  const isFavorite = (imdbID) => favorites.some((fav) => fav.imdbID === imdbID);

  const toggleFavorite = (movie, e) => {
    if (e) e.stopPropagation();
    setFavorites((prev) => {
      const exists = prev.some((item) => item.imdbID === movie.imdbID);
      if (exists) {
        return prev.filter((item) => item.imdbID !== movie.imdbID);
      }
      return [
        {
          imdbID: movie.imdbID,
          Title: movie.Title,
          Year: movie.Year,
          Type: movie.Type,
          Poster: movie.Poster
        },
        ...prev
      ];
    });
  };

  // Pagination Calculations (OMDb returns 10 items per page)
  const totalPages = Math.ceil(totalResults / 10);

  const getPageNumbers = () => {
    const pages = [];
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, page + 2);
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    return pages;
  };

  return (
    <div className="app-shell">
      {/* Top Navbar */}
      <header className="navbar">
        <div className="navbar-inner">
          <div className="brand" onClick={() => setActiveTab('search')}>
            <div className="brand-icon">
              <Film size={20} />
            </div>
            <div>
              <h1 className="brand-title">CinePulse</h1>
              <p className="brand-sub">OMDb Movie Search & Favorites</p>
            </div>
          </div>

          <div className="nav-tabs">
            <button
              className={`tab-btn ${activeTab === 'search' ? 'active' : ''}`}
              onClick={() => setActiveTab('search')}
            >
              <Search size={15} />
              <span>Explore Movies</span>
            </button>

            <button
              className={`tab-btn ${activeTab === 'favorites' ? 'active' : ''}`}
              onClick={() => setActiveTab('favorites')}
            >
              <Heart size={15} fill={activeTab === 'favorites' ? '#0b0f19' : 'none'} />
              <span>Favorites</span>
              <span className="fav-badge">{favorites.length}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="container">
        {/* TAB 1: SEARCH & DISCOVER */}
        {activeTab === 'search' && (
          <>
            {/* Search + Filters */}
            <section className="search-section">
              <div className="search-controls">
                <div className="search-input-wrap">
                  <Search size={16} className="search-icon" />
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Search movies, series, or episodes (e.g., Inception, Interstellar)..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                  />
                  {searchInput && (
                    <button
                      className="clear-btn"
                      onClick={() => setSearchInput('')}
                      title="Clear search"
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>

                <select
                  className="filter-select"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                >
                  <option value="">All Types</option>
                  <option value="movie">Movies</option>
                  <option value="series">TV Series</option>
                  <option value="episode">Episodes</option>
                </select>

                <input
                  type="number"
                  className="year-input"
                  placeholder="Year (e.g. 2024)"
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value)}
                />
              </div>

              <div className="search-meta-bar">
                <span>
                  {totalResults > 0
                    ? `Found ${totalResults.toLocaleString()} results (Page ${page} of ${totalPages})`
                    : 'Type a movie title to search OMDb database'}
                </span>
                <span className="debounce-tag">500ms Debounced Search Active</span>
              </div>
            </section>

            {/* Loading State */}
            {loading && (
              <div className="status-box">
                <Loader2 size={36} className="spinner" />
                <h3 className="status-title">Searching OMDb...</h3>
                <p className="status-desc">Fetching matching posters and titles.</p>
              </div>
            )}

            {/* Error or Empty Search Prompt */}
            {!loading && error && (
              <div className="status-box error">
                <AlertCircle size={36} color="#f43f5e" style={{ margin: '0 auto' }} />
                <h3 className="status-title">No Results / API Notice</h3>
                <p className="status-desc">{error}</p>
              </div>
            )}

            {!loading && !error && !debouncedQuery.trim() && (
              <div className="status-box">
                <Film size={40} color="#64748b" style={{ margin: '0 auto' }} />
                <h3 className="status-title">Start Typing to Search Movies</h3>
                <p className="status-desc">
                  Search any movie, actor keyword, or TV show title using the search bar above.
                </p>
              </div>
            )}

            {/* Movie Results Grid */}
            {!loading && !error && movies.length > 0 && (
              <>
                <div className="movie-grid">
                  {movies.map((movie) => {
                    const saved = isFavorite(movie.imdbID);
                    const hasPoster = movie.Poster && movie.Poster !== 'N/A';

                    return (
                      <article key={movie.imdbID} className="movie-card">
                        <div
                          className="poster-wrap"
                          onClick={() => setSelectedMovieId(movie.imdbID)}
                        >
                          {hasPoster ? (
                            <img
                              src={movie.Poster}
                              alt={movie.Title}
                              className="poster-img"
                              loading="lazy"
                            />
                          ) : (
                            <div className="poster-fallback">
                              <Film size={32} />
                              <span>No Poster Available</span>
                            </div>
                          )}

                          <span className="type-badge">{movie.Type}</span>

                          <button
                            className={`fav-float-btn ${saved ? 'saved' : ''}`}
                            onClick={(e) => toggleFavorite(movie, e)}
                            title={saved ? 'Remove from Favorites' : 'Add to Favorites'}
                          >
                            <Heart size={16} fill={saved ? '#f43f5e' : 'none'} />
                          </button>
                        </div>

                        <div className="card-info">
                          <h2
                            className="movie-title"
                            onClick={() => setSelectedMovieId(movie.imdbID)}
                          >
                            {movie.Title}
                          </h2>

                          <div className="movie-footer">
                            <span>{movie.Year}</span>
                            <button
                              className="details-link"
                              onClick={() => setSelectedMovieId(movie.imdbID)}
                            >
                              Details & Ratings →
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Pagination Bar */}
                {totalPages > 1 && (
                  <div className="pagination-bar">
                    <button
                      className="page-btn"
                      disabled={page === 1}
                      onClick={() => {
                        setPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      <ChevronLeft size={16} />
                      <span>Prev</span>
                    </button>

                    {getPageNumbers().map((num) => (
                      <button
                        key={num}
                        className={`page-btn ${page === num ? 'active' : ''}`}
                        onClick={() => {
                          setPage(num);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        {num}
                      </button>
                    ))}

                    <button
                      className="page-btn"
                      disabled={page >= totalPages}
                      onClick={() => {
                        setPage((p) => Math.min(totalPages, p + 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      <span>Next</span>
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* TAB 2: FAVORITES COLLECTION */}
        {activeTab === 'favorites' && (
          <>
            <div style={{ marginBottom: '20px' }}>
              <h2 style={{ fontSize: '22px', fontWeight: 800 }}>Your Favorite Movies</h2>
              <p style={{ fontSize: '13px', color: '#94a3b8' }}>
                Click any movie to inspect full plot details and IMDb / Rotten Tomatoes ratings.
              </p>
            </div>

            {favorites.length === 0 ? (
              <div className="status-box">
                <Heart size={40} color="#64748b" style={{ margin: '0 auto' }} />
                <h3 className="status-title">No Favorites Saved Yet</h3>
                <p className="status-desc">
                  Click the heart icon on any movie card while searching to save it here.
                </p>
              </div>
            ) : (
              <div className="movie-grid">
                {favorites.map((movie) => {
                  const hasPoster = movie.Poster && movie.Poster !== 'N/A';
                  return (
                    <article key={movie.imdbID} className="movie-card">
                      <div
                        className="poster-wrap"
                        onClick={() => setSelectedMovieId(movie.imdbID)}
                      >
                        {hasPoster ? (
                          <img src={movie.Poster} alt={movie.Title} className="poster-img" />
                        ) : (
                          <div className="poster-fallback">
                            <Film size={32} />
                            <span>No Poster</span>
                          </div>
                        )}
                        <span className="type-badge">{movie.Type}</span>
                        <button
                          className="fav-float-btn saved"
                          onClick={(e) => toggleFavorite(movie, e)}
                          title="Remove from Favorites"
                        >
                          <Heart size={16} fill="#f43f5e" />
                        </button>
                      </div>

                      <div className="card-info">
                        <h2
                          className="movie-title"
                          onClick={() => setSelectedMovieId(movie.imdbID)}
                        >
                          {movie.Title}
                        </h2>
                        <div className="movie-footer">
                          <span>{movie.Year}</span>
                          <button
                            className="details-link"
                            onClick={() => setSelectedMovieId(movie.imdbID)}
                          >
                            View Details →
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>

      {/* MOVIE DETAILS & RATINGS MODAL */}
      {selectedMovieId && (
        <div className="modal-backdrop" onClick={() => setSelectedMovieId(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => setSelectedMovieId(null)}
              title="Close"
            >
              <X size={18} />
            </button>

            {detailsLoading && (
              <div style={{ padding: '60px 20px', textAlign: 'center' }}>
                <Loader2 size={36} className="spinner" />
                <p style={{ marginTop: '12px', color: '#94a3b8' }}>
                  Loading movie details & ratings...
                </p>
              </div>
            )}

            {!detailsLoading && detailsError && (
              <div style={{ padding: '40px 20px', textAlign: 'center', color: '#f43f5e' }}>
                <p>{detailsError}</p>
              </div>
            )}

            {!detailsLoading && movieDetails && (
              <div className="detail-layout">
                <div>
                  {movieDetails.Poster && movieDetails.Poster !== 'N/A' ? (
                    <img
                      src={movieDetails.Poster}
                      alt={movieDetails.Title}
                      className="detail-poster"
                    />
                  ) : (
                    <div
                      className="poster-fallback"
                      style={{ height: '360px', borderRadius: '14px', background: '#0b0f19' }}
                    >
                      <Film size={40} />
                      <span>No Poster</span>
                    </div>
                  )}
                </div>

                <div>
                  <h2 className="detail-title">{movieDetails.Title}</h2>

                  <div className="detail-tags">
                    <span className="detail-tag">
                      <Calendar size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                      {movieDetails.Released !== 'N/A' ? movieDetails.Released : movieDetails.Year}
                    </span>
                    {movieDetails.Runtime !== 'N/A' && (
                      <span className="detail-tag">
                        <Clock size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                        {movieDetails.Runtime}
                      </span>
                    )}
                    {movieDetails.Rated !== 'N/A' && (
                      <span className="detail-tag">{movieDetails.Rated}</span>
                    )}
                    {movieDetails.Genre !== 'N/A' && (
                      <span className="detail-tag">{movieDetails.Genre}</span>
                    )}
                  </div>

                  {/* Ratings Section (IMDb + Rotten Tomatoes + Metacritic) */}
                  <div className="ratings-row">
                    {movieDetails.imdbRating && movieDetails.imdbRating !== 'N/A' && (
                      <div className="rating-chip">
                        <span className="rating-source">IMDb Rating</span>
                        <span className="rating-val">
                          <Star size={14} fill="#fbbf24" /> {movieDetails.imdbRating} / 10
                        </span>
                      </div>
                    )}

                    {movieDetails.Ratings &&
                      movieDetails.Ratings.filter((r) => r.Source !== 'Internet Movie Database').map(
                        (rating) => (
                          <div key={rating.Source} className="rating-chip">
                            <span className="rating-source">{rating.Source}</span>
                            <span className="rating-val">{rating.Value}</span>
                          </div>
                        )
                      )}
                  </div>

                  <p className="detail-plot">
                    {movieDetails.Plot !== 'N/A'
                      ? movieDetails.Plot
                      : 'No plot summary available for this title.'}
                  </p>

                  <div className="detail-credits">
                    {movieDetails.Director !== 'N/A' && (
                      <p>
                        <strong>Director:</strong> {movieDetails.Director}
                      </p>
                    )}
                    {movieDetails.Actors !== 'N/A' && (
                      <p>
                        <strong>Cast:</strong> {movieDetails.Actors}
                      </p>
                    )}
                    {movieDetails.Language !== 'N/A' && (
                      <p>
                        <strong>Language:</strong> {movieDetails.Language}
                      </p>
                    )}
                    {movieDetails.Awards !== 'N/A' && (
                      <p>
                        <Award
                          size={14}
                          color="#fbbf24"
                          style={{ verticalAlign: 'middle', marginRight: 4 }}
                        />
                        <strong>Awards:</strong> {movieDetails.Awards}
                      </p>
                    )}
                  </div>

                  <button
                    className={`fav-action-btn ${
                      isFavorite(movieDetails.imdbID) ? 'remove' : 'add'
                    }`}
                    onClick={() => toggleFavorite(movieDetails)}
                  >
                    <Heart
                      size={16}
                      fill={isFavorite(movieDetails.imdbID) ? '#ffffff' : 'none'}
                    />
                    <span>
                      {isFavorite(movieDetails.imdbID)
                        ? 'Remove from Favorites'
                        : 'Add to Favorites'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}