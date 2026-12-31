import { Search, X } from 'lucide-react';

interface CategoryFilterBarProps {
  categories: readonly string[];
  activeCategory: string;
  onCategoryChange: (category: string) => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  searchPlaceholder?: string;
}

export function CategoryFilterBar({
  categories,
  activeCategory,
  onCategoryChange,
  searchQuery = '',
  onSearchChange,
  searchPlaceholder = 'Search designs...',
}: CategoryFilterBarProps) {
  const allOptions = ['All', ...categories];

  return (
    <div className="flex flex-col gap-4 rounded-sm border border-brand-hairline bg-white p-4 sm:p-5 shadow-soft">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        {/* Category Pills */}
        <div
          role="tablist"
          aria-label="Filter by category"
          className="flex flex-wrap gap-2"
        >
          {allOptions.map((category) => {
            const isSelected = activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onCategoryChange(category)}
                className={`min-h-9 rounded-sm border px-3.5 py-1.5 text-xs font-medium tracking-[0.06em] transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-mocha bg-mocha text-white'
                    : 'border-mocha/20 bg-ivory/60 text-mocha hover:border-mocha hover:bg-ivory'
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>

        {/* Optional Search Input */}
        {onSearchChange && (
          <div className="relative w-full lg:w-72 shrink-0">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mocha-light"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="min-h-10 w-full rounded-sm border border-mocha/20 bg-white pl-9 pr-9 py-2 text-sm text-mocha placeholder:text-mocha-light/60 focus:border-champagne focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-sm p-1 text-mocha-light hover:text-mocha cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
