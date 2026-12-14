import { useState, useMemo, useEffect } from 'react';
import { Search, Package, Scissors, Sparkles, ShoppingBag, RefreshCw, Star } from 'lucide-react';
import { useServices, useProducts } from '../hooks/usePOS';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Card } from '../../../components/ui/Card';
import { clsx } from 'clsx';
import { useAuthStore } from '../../../stores/authStore';
import type { Service } from '../../calendar/types';
import type { Product } from '../hooks/usePOS';

interface ServiceProductCatalogProps {
  onAddService: (service: Service, variantId?: string) => void;
  onAddProduct: (product: Product, variantId?: string) => void;
  className?: string;
}

const categoryIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  Massage: Scissors,
  Facial: Sparkles,
  Scrub: Sparkles,
  Retail: ShoppingBag,
  Product: Package,
  Addon: Scissors,
  Default: Package,
};

const categoryColors: Record<string, string> = {
  Massage: 'bg-blue-100 text-blue-800',
  Facial: 'bg-pink-100 text-pink-800',
  Scrub: 'bg-green-100 text-green-800',
  Retail: 'bg-amber-100 text-amber-800',
  Product: 'bg-purple-100 text-purple-800',
  Addon: 'bg-orange-100 text-orange-800',
  Default: 'bg-neutral-100 text-neutral-800',
};

interface ServiceCardProps {
  service: Service;
  onAddService: (service: Service, variantId?: string) => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  viewMode: 'grid' | 'list';
}

function FavoriteToggle({ name, isFavorite, onToggle }: { name: string; isFavorite: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="absolute right-2 top-2 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white text-amber-500 shadow-sm hover:bg-amber-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
      aria-label={`${isFavorite ? 'Remove' : 'Add'} ${name} ${isFavorite ? 'from' : 'to'} favorites`}
      aria-pressed={isFavorite}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
    >
      <Star className="h-5 w-5" fill={isFavorite ? 'currentColor' : 'none'} />
    </button>
  );
}

function ServiceCard({ service, onAddService, isFavorite, onToggleFavorite, viewMode }: ServiceCardProps) {
  const primaryVariant = service.variants?.[0];
  const hasVariants = service.variants && service.variants.length > 1;
  const Icon = categoryIcons[service.category] || categoryIcons.Default;
  const badgeColor = categoryColors[service.category] || categoryColors.Default;

  const handleClick = () => {
    onAddService(service, primaryVariant?.id);
  };

  const renderMainContent = () => (
    <div className={clsx('p-4 flex-1', viewMode === 'list' ? 'flex items-center gap-4' : 'flex flex-col')}>
      <div className={clsx('flex items-center gap-2 mb-2', viewMode === 'list' ? 'mb-0' : '')}>
        <Icon className="h-5 w-5 text-primary-600" />
        <Badge variant="neutral" className={clsx(badgeColor, 'text-xs')}>
          {service.category}
        </Badge>
      </div>

      <h3 className={clsx('font-medium text-neutral-900 truncate', viewMode === 'list' ? 'text-lg' : 'text-sm')}>
        {service.name}
      </h3>

      {viewMode !== 'list' && (
        <>
          <p className="text-xs text-neutral-500 mt-1">
            {service.durationMin} min
          </p>
          <p className="text-sm font-semibold text-neutral-900 mt-2">
            ₱{(service.basePrice / 100).toLocaleString()}
          </p>
        </>
      )}

      {viewMode === 'list' && (
        <div className="flex items-center gap-4 ml-auto">
          <span className="text-sm text-neutral-500">{service.durationMin} min</span>
          <span className="text-lg font-semibold text-neutral-900">₱{(service.basePrice / 100).toLocaleString()}</span>
        </div>
      )}
    </div>
  );

  return (
    <Card
      key={service.id}
      className={clsx(
        'relative flex flex-col h-full transition-all duration-200 hover:shadow-md',
        viewMode === 'list' ? 'flex-row items-center' : ''
      )}
      onClick={handleClick}
    >
      <FavoriteToggle name={service.name} isFavorite={isFavorite} onToggle={onToggleFavorite} />
      {renderMainContent()}
      {hasVariants && (
        <div className="border-t border-neutral-200 p-3 bg-neutral-50">
          <p className="text-xs font-medium text-neutral-700 mb-2">Choose a duration:</p>
          <div className="flex flex-wrap gap-2">
            {service.variants.map((variant) => (
              <Button
                key={variant.id}
                variant="secondary"
                size="sm"
                className="min-w-[8rem] justify-center text-left"
                onClick={(event) => {
                  event.stopPropagation();
                  onAddService(service, variant.id);
                }}
              >
                <span className="truncate">{variant.name}</span>
                <span className="text-xs text-neutral-500">
                  {variant.durationMin}min · ₱{(variant.price / 100).toLocaleString()}
                </span>
              </Button>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

interface ProductCardProps {
  product: Product;
  onAddProduct: (product: Product, variantId?: string) => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  showVariants: string | null;
  setShowVariants: (id: string | null) => void;
  viewMode: 'grid' | 'list';
}

function ProductCard({ product, onAddProduct, isFavorite, onToggleFavorite, showVariants, setShowVariants, viewMode }: ProductCardProps) {
  const primaryVariant = product.variants?.[0];
  const hasVariants = product.variants && product.variants.length > 1;
  const isLowStock = product.trackStock && product.stockQuantity !== undefined && product.stockQuantity <= product.minStockLevel;
  const isOutOfStock = product.trackStock && product.stockQuantity === 0;
  const Icon = categoryIcons[product.category] || categoryIcons.Default;
  const badgeColor = categoryColors[product.category] || categoryColors.Default;
  const isExpanded = showVariants === product.id;

  const handleClick = () => {
    if (isOutOfStock) return;
    if (hasVariants && !isExpanded) {
      setShowVariants(product.id);
    } else {
      onAddProduct(product, primaryVariant?.id);
      setShowVariants(null);
    }
  };

  const renderMainContent = () => (
    <div className={clsx('p-4 flex-1 relative', viewMode === 'list' ? 'flex items-center gap-4' : 'flex flex-col')}>
      {isOutOfStock && (
        <div className="absolute inset-0 bg-black/30 rounded-xl flex items-center justify-center z-10">
          <span className="bg-red-600 text-white px-3 py-1 rounded-lg text-sm font-medium">Out of Stock</span>
        </div>
      )}

      <div className={clsx('flex items-center gap-2 mb-2 relative z-10', viewMode === 'list' ? 'mb-0' : '')}>
        <Icon className="h-5 w-5 text-primary-600" />
        <Badge variant="neutral" className={clsx(badgeColor, 'text-xs')}>
          {product.category}
        </Badge>
      </div>

      <h3 className={clsx('font-medium text-neutral-900 truncate relative z-10', viewMode === 'list' ? 'text-lg' : 'text-sm')}>
        {product.name}
      </h3>

      {isLowStock && !isOutOfStock && (
        <Badge variant="warning" className="text-xs mt-1 self-start relative z-10">
          Low Stock ({product.stockQuantity})
        </Badge>
      )}

      {viewMode !== 'list' && (
        <>
          <p className="text-sm font-semibold text-neutral-900 mt-2 relative z-10">
            ₱{(product.basePrice / 100).toLocaleString()}
          </p>
        </>
      )}

      {viewMode === 'list' && (
        <div className="flex items-center gap-4 ml-auto relative z-10">
          <span className="text-lg font-semibold text-neutral-900">₱{(product.basePrice / 100).toLocaleString()}</span>
        </div>
      )}
    </div>
  );

  const renderVariants = () => (
    <div className="border-t border-neutral-200 p-3 bg-neutral-50">
      <p className="text-xs font-medium text-neutral-700 mb-2">Select variant:</p>
      <div className="flex flex-wrap gap-2">
        {product.variants?.map((variant) => (
          <Button
            key={variant.id}
            variant="secondary"
            size="sm"
            className="flex-1 min-w-[120px] justify-start text-left"
            disabled={variant.stockQuantity === 0}
            onClick={(e) => {
              e.stopPropagation();
              onAddProduct(product, variant.id);
              setShowVariants(null);
            }}
          >
            <span className="truncate">{variant.name}</span>
            <span className="text-xs text-neutral-500 ml-2">
              ₱{(variant.price / 100).toLocaleString()}
              {variant.stockQuantity !== undefined && ` • Stock: ${variant.stockQuantity}`}
            </span>
          </Button>
        ))}
        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            setShowVariants(null);
          }}
        >
          Cancel
        </Button>
      </div>
    </div>
  );

  return (
    <Card
      key={product.id}
      className={clsx(
        'relative flex flex-col h-full transition-all duration-200 hover:shadow-md',
        isOutOfStock ? 'opacity-50' : '',
        viewMode === 'list' ? 'flex-row items-center' : ''
      )}
      onClick={handleClick}
    >
      <FavoriteToggle name={product.name} isFavorite={isFavorite} onToggle={onToggleFavorite} />
      {renderMainContent()}
      {hasVariants && isExpanded && !isOutOfStock && renderVariants()}
    </Card>
  );
}

export function ServiceProductCatalog({ onAddService, onAddProduct, className }: ServiceProductCatalogProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showVariants, setShowVariants] = useState<string | null>(null);
  const [favoriteKeys, setFavoriteKeys] = useState<string[]>([]);
  const [favoritesError, setFavoritesError] = useState<string | null>(null);
  const userId = useAuthStore((state) => state.user?.id);
  const favoritesStorageKey = userId ? `spa-pos-favorites-${userId}` : undefined;

  useEffect(() => {
    if (!favoritesStorageKey) {
      setFavoriteKeys([]);
      return;
    }

    try {
      const savedFavorites = window.localStorage.getItem(favoritesStorageKey);
      if (savedFavorites === null) {
        setFavoriteKeys([]);
        setFavoritesError(null);
        return;
      }

      const parsedFavorites: unknown = JSON.parse(savedFavorites);
      if (!Array.isArray(parsedFavorites) || parsedFavorites.some((key) => typeof key !== 'string')) {
        throw new Error('Saved favorites have an invalid format');
      }
      setFavoriteKeys(parsedFavorites);
      setFavoritesError(null);
    } catch (error) {
      console.error('Failed to load POS favorites:', error);
      setFavoritesError('Saved favorites could not be loaded.');
    }
  }, [favoritesStorageKey]);

  const {
    data: services,
    isLoading: servicesLoading,
    isError: servicesError,
    refetch: refetchServices,
  } = useServices(undefined, true);
  const {
    data: products,
    isLoading: productsLoading,
    isError: productsError,
    refetch: refetchProducts,
  } = useProducts(undefined, true);
  const hasCatalogError = servicesError || productsError;

  const servicesList: Service[] = services || [];
  const productsList: Product[] = products || [];

  const serviceCategories = useMemo(() => {
    const cats = new Set(servicesList.map(s => s.category));
    return Array.from(cats).sort();
  }, [servicesList]);

  const productCategories = useMemo(() => {
    const cats = new Set(productsList.map(p => p.category));
    return Array.from(cats).sort();
  }, [productsList]);

  const allCategories = useMemo(() => {
    const cats = new Set([...serviceCategories, ...productCategories]);
    return ['All', ...Array.from(cats).sort()];
  }, [serviceCategories, productCategories]);

  const filteredServices = useMemo(() => {
    return servicesList.filter(service => {
      const matchesSearch = service.name.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = selectedCategory === 'All' || service.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [servicesList, search, selectedCategory]);

  const filteredProducts = useMemo(() => {
    return productsList.filter(product => {
      const matchesSearch = product.name.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = selectedCategory === 'All' || product.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [productsList, search, selectedCategory]);

  const favoriteItems = useMemo(() => [
    ...servicesList
      .filter((service) => favoriteKeys.includes(`service:${service.id}`))
      .map((service) => ({
        key: `service:${service.id}`,
        name: service.name,
        price: service.variants?.[0]?.price ?? service.basePrice,
        type: 'service' as const,
        item: service,
      })),
    ...productsList
      .filter((product) => favoriteKeys.includes(`product:${product.id}`))
      .map((product) => ({
        key: `product:${product.id}`,
        name: product.name,
        price: product.variants?.[0]?.price ?? product.basePrice,
        type: 'product' as const,
        item: product,
      })),
  ], [servicesList, productsList, favoriteKeys]);

  const toggleFavorite = (key: string) => {
    const nextFavorites = favoriteKeys.includes(key)
      ? favoriteKeys.filter((favoriteKey) => favoriteKey !== key)
      : [...favoriteKeys, key];
    setFavoriteKeys(nextFavorites);

    if (!favoritesStorageKey) {
      setFavoritesError('Favorites are not saved because no account is active.');
      return;
    }

    try {
      window.localStorage.setItem(favoritesStorageKey, JSON.stringify(nextFavorites));
      setFavoritesError(null);
    } catch (error) {
      console.error('Failed to save POS favorites:', error);
      setFavoritesError('Favorites could not be saved on this device.');
    }
  };

  if (servicesLoading || productsLoading) {
    return (
      <div className={clsx('flex-1 overflow-y-auto p-4 space-y-4', className)}>
        <div className="flex items-center justify-between mb-4">
          <Input
            placeholder="Search services & products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
            disabled
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[...Array(8)].map((_, i) => (
            <Card key={i} className="h-32 animate-pulse bg-neutral-100" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={clsx('flex-1 flex flex-col overflow-hidden', className)}>
      {/* Toolbar */}
      <div className="p-4 border-b border-neutral-200 bg-white flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <div className="flex-1 flex items-center gap-2 relative">
          <Search className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Search services & products..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full sm:w-72 pl-9"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-neutral-100 rounded-lg p-1">
            <Button
              variant={viewMode === 'grid' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
            </Button>
            <Button
              variant={viewMode === 'list' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setViewMode('list')}
              aria-label="List view"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </Button>
          </div>
        </div>
      </div>

      <div className="border-b border-neutral-200 bg-white px-4 py-3">
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Catalog categories">
          {allCategories.map((category) => (
            <Button
              key={category}
              variant={selectedCategory === category ? 'primary' : 'secondary'}
              size="sm"
              className="shrink-0 whitespace-nowrap"
              aria-pressed={selectedCategory === category}
              onClick={() => setSelectedCategory(category)}
            >
              {category}
            </Button>
          ))}
        </div>
      </div>

      {/* Catalog Grid */}
      <div className="flex-1 overflow-y-auto p-4">
        {favoritesError && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800" role="status">
            {favoritesError}
          </div>
        )}
        <section className="mb-6" aria-label="Favorite services and products">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-neutral-500">
            <Star className="h-4 w-4 text-amber-500" />
            Favorites
          </h3>
          {favoriteItems.length > 0 ? (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {favoriteItems.map((favorite) => (
                <Button
                  key={favorite.key}
                  variant="secondary"
                  size="sm"
                  className="shrink-0"
                  onClick={() => {
                    if (favorite.type === 'service') {
                      onAddService(favorite.item, favorite.item.variants?.[0]?.id);
                    } else {
                      onAddProduct(favorite.item, favorite.item.variants?.[0]?.id);
                    }
                  }}
                >
                  <Star className="h-4 w-4 text-amber-500" fill="currentColor" />
                  <span>{favorite.name}</span>
                  <span className="text-xs text-neutral-500">₱{(favorite.price / 100).toLocaleString()}</span>
                </Button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-neutral-500">Tap the star on a service or product to add it here.</p>
          )}
        </section>

        {hasCatalogError && (
          <div className="mb-4 flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between" role="alert">
            <p>
              Could not load {servicesError && productsError ? 'services or products' : servicesError ? 'services' : 'products'}.
              Check the API connection and retry.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                if (servicesError) void refetchServices();
                if (productsError) void refetchProducts();
              }}
            >
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </div>
        )}
        {filteredServices.length === 0 && filteredProducts.length === 0 && !hasCatalogError ? (
          <div className="text-center py-16 text-neutral-500">
            <Package className="mx-auto h-16 w-16 text-neutral-300 mb-4" />
            <p className="text-lg font-medium">No items found</p>
            <p className="text-sm">Try adjusting your search or filter</p>
          </div>
        ) : (
          <>
            {filteredServices.length > 0 && (
              <div className="mb-6">
                <h3 className="text-sm font-semibold text-neutral-500 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Scissors className="h-4 w-4" />
                  Services ({filteredServices.length})
                </h3>
                <div className={clsx(
                  'gap-3',
                  viewMode === 'grid' ? 'grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'flex flex-col'
                )}>
                  {filteredServices.map(service => (
                    <ServiceCard
                      key={service.id}
                      service={service}
                      onAddService={onAddService}
                      isFavorite={favoriteKeys.includes(`service:${service.id}`)}
                      onToggleFavorite={() => toggleFavorite(`service:${service.id}`)}
                      viewMode={viewMode}
                    />
                  ))}
                </div>
              </div>
            )}

            {filteredProducts.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-neutral-500 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4" />
                  Products ({filteredProducts.length})
                </h3>
                <div className={clsx(
                  'gap-3',
                  viewMode === 'grid' ? 'grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4' : 'flex flex-col'
                )}>
                  {filteredProducts.map(product => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onAddProduct={onAddProduct}
                      isFavorite={favoriteKeys.includes(`product:${product.id}`)}
                      onToggleFavorite={() => toggleFavorite(`product:${product.id}`)}
                      showVariants={showVariants}
                      setShowVariants={setShowVariants}
                      viewMode={viewMode}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}