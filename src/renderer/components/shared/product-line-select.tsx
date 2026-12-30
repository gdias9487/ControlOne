import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PackagePlus, Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FieldErrorTip, invalidControlClass } from '@/components/ui/field-error';
import { cn, formatCurrency, unwrapApi } from '@/utils';
import { useBusinessProfile } from '@/hooks/use-business-profile';

export const NEW_PRODUCT_VALUE = '__new_product__';

export type ProductLineSelection =
  | { kind: 'product'; productId: string; productName: string; unitPrice: string }
  | { kind: 'adHoc'; productName: string }
  | { kind: 'newProduct' };

interface ProductLineSelectProps {
  productId: string;
  productName: string;
  isAdHoc: boolean;
  disabledIds?: Set<string>;
  onSelect: (selection: ProductLineSelection) => void;
  onClear: () => void;
  invalid?: boolean;
}

export function ProductLineSelect({
  productId,
  productName,
  isAdHoc,
  disabledIds,
  onSelect,
  onClear,
  invalid = false,
}: ProductLineSelectProps) {
  const { copy } = useBusinessProfile();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  const { data, isFetching } = useQuery({
    queryKey: ['products-options', debouncedQuery],
    queryFn: async () =>
      unwrapApi(
        await window.cleideApi.products.list({
          page: 1,
          pageSize: 200,
          sortBy: 'name',
          sortOrder: 'asc',
          status: 'ACTIVE',
          search: debouncedQuery || undefined,
        }),
      ),
    enabled: open,
  });

  const products = data?.items ?? [];

  const selectedLabel = isAdHoc
    ? productName
      ? `${productName} (avulso)`
      : ''
    : productName;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => !disabledIds?.has(p.id) || p.id === productId);
    if (!q) return list;
    return list.filter(
      (p) => p.name.toLowerCase().includes(q) || p.internalCode.toLowerCase().includes(q),
    );
  }, [products, query, disabledIds, productId]);

  const exactMatch = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    return products.find((p) => p.name.toLowerCase() === q) ?? null;
  }, [products, query]);

  if (selectedLabel) {
    return (
      <div className="relative">
      <div className={cn('flex h-10 items-center gap-2 rounded-xl border bg-card px-3', invalidControlClass(invalid))}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{selectedLabel}</p>
          {isAdHoc ? (
            <p className="text-[11px] text-muted-foreground">{copy.adHocHint}</p>
          ) : null}
        </div>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="h-7 w-7 shrink-0"
          onClick={onClear}
          aria-label={copy.swapAria}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
      <FieldErrorTip show={invalid} />
      </div>
    );
  }

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        invalid={invalid}
        className="pl-9"
        placeholder="Buscar ou digitar item avulso..."
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          window.setTimeout(() => setOpen(false), 150);
        }}
      />

      {open ? (
        <div className="absolute z-50 mt-1 max-h-64 w-full overflow-auto rounded-xl border bg-popover p-1 shadow-elev">
          <button
            type="button"
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-primary hover:bg-muted"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onSelect({ kind: 'newProduct' });
              setQuery('');
              setOpen(false);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            {copy.registerNew}
          </button>

          {filtered.map((product) => (
            <button
              key={product.id}
              type="button"
              className={cn(
                'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm hover:bg-muted',
                productId === product.id && 'bg-muted',
              )}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onSelect({
                  kind: 'product',
                  productId: product.id,
                  productName: product.name,
                  unitPrice: product.salePrice,
                });
                setQuery('');
                setOpen(false);
              }}
            >
              <span className="truncate">{product.name}</span>
              <span className="ml-2 shrink-0 text-xs text-muted-foreground">
                {formatCurrency(product.salePrice)}
              </span>
            </button>
          ))}

          {filtered.length === 0 && !query.trim() && !isFetching ? (
            <p className="px-3 py-2 text-sm text-muted-foreground">
              {copy.noneInSelect}
            </p>
          ) : null}

          {query.trim() && !exactMatch ? (
            <button
              type="button"
              className="mt-1 flex w-full items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-left text-sm hover:bg-muted"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onSelect({ kind: 'adHoc', productName: query.trim() });
                setQuery('');
                setOpen(false);
              }}
            >
              <PackagePlus className="h-4 w-4" />
              Venda avulsa: “{query.trim()}”
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
