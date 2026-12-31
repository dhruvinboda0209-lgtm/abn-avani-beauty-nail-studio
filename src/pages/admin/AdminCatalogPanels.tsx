import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SafeImage } from '@/components/ui/SafeImage';
import { SelectField, TextInput, TextareaField } from '@/components/ui/FormFields';
import { EmptyState } from '@/components/ui/StateViews';
import {
  APPOINTMENT_CATEGORIES,
  NAIL_COLOUR_OPTIONS,
  NAIL_DESIGN_OPTIONS,
  PRESS_ON_NAIL_CATEGORIES,
  SERVICE_LOCATIONS,
} from '@/lib/constants';
import {
  formatInrPrice,
  getEffectiveProductPrice,
  parseOptionalPrice,
  parseValidQuantity,
  sanitizePlainText,
} from '@/lib/validation';
import { formatAvailabilityLabel } from '@/services/catalogService';
import {
  deleteProductImageFromStorage,
  uploadProductImage,
} from '@/services/storageService';
import type {
  Appointment,
  AppointmentCategory,
  AppointmentStatus,
  BusinessSettings,
  MobileCoverProduct,
  NailColourOption,
  NailDesignOption,
  PressOnNailCategory,
  PressOnNailProduct,
  ProductAvailability,
  ServiceLocation,
  StudioService,
} from '@/types';

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || `item-${Date.now()}`
  );
}

/* ============================================================================
 * UNIFIED PRODUCT MANAGEMENT (MOBILE COVERS + PRESS-ON NAILS)
 * ========================================================================== */
export function AdminProductsSection({
  covers,
  pressOns,
  settings,
  onSaveCover,
  onDeleteCover,
  onSavePressOn,
  onDeletePressOn,
}: {
  covers: MobileCoverProduct[];
  pressOns: PressOnNailProduct[];
  settings: BusinessSettings;
  onSaveCover: (item: MobileCoverProduct) => Promise<{ ok: boolean; error?: string }>;
  onDeleteCover: (id: string) => Promise<{ ok: boolean; error?: string }>;
  onSavePressOn: (item: PressOnNailProduct) => Promise<{ ok: boolean; error?: string }>;
  onDeletePressOn: (id: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [activeKind, setActiveKind] = useState<'Mobile Covers' | 'Press-On Nails'>(
    'Mobile Covers'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  // Common Form State
  const [productName, setProductName] = useState('');
  const [skuText, setSkuText] = useState('');
  const [description, setDescription] = useState('');
  const [priceText, setPriceText] = useState('');
  const [discountPriceText, setDiscountPriceText] = useState('');
  const [stockText, setStockText] = useState('1');
  const [isPublished, setIsPublished] = useState(true);
  const [galleryUrls, setGalleryUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Mobile Cover specific
  const [mobileModel, setMobileModel] = useState('');
  const [additionalDesign, setAdditionalDesign] = useState('');

  // Press-On specific
  const pressOnSubCats = settings.press_on_categories?.length
    ? settings.press_on_categories
    : [...PRESS_ON_NAIL_CATEGORIES];
  const [pressOnSubCategory, setPressOnSubCategory] = useState<string>(
    pressOnSubCats[0] ?? 'Bridal Press-On Nails'
  );
  const [availability, setAvailability] =
    useState<ProductAvailability>('made_to_order');
  const [colours, setColours] = useState<NailColourOption[]>([
    ...NAIL_COLOUR_OPTIONS,
  ]);
  const [designs, setDesigns] = useState<NailDesignOption[]>([
    ...NAIL_DESIGN_OPTIONS,
  ]);

  function resetForm(nextKind = activeKind) {
    setActiveKind(nextKind);
    setEditingId(null);
    setProductName('');
    setSkuText('');
    setDescription('');
    setPriceText('');
    setDiscountPriceText('');
    setStockText('1');
    setIsPublished(true);
    setGalleryUrls([]);
    setMobileModel('');
    setAdditionalDesign('');
    setPressOnSubCategory(pressOnSubCats[0] ?? 'Bridal Press-On Nails');
    setAvailability('made_to_order');
    setFormError(null);
  }

  function startEditCover(cover: MobileCoverProduct) {
    setActiveKind('Mobile Covers');
    setEditingId(cover.id);
    setProductName(cover.name);
    setSkuText(cover.sku ?? '');
    setMobileModel(cover.mobile_model);
    setAdditionalDesign(cover.additional_design);
    setDescription(cover.additional_design);
    setPriceText(cover.price !== null ? String(cover.price) : '');
    setDiscountPriceText(
      cover.discount_price !== null && cover.discount_price !== undefined
        ? String(cover.discount_price)
        : ''
    );
    setStockText(String(cover.quantity));
    setGalleryUrls(
      cover.gallery_urls.length > 0 ? cover.gallery_urls : [cover.image_url]
    );
    setIsPublished(cover.is_published);
    setFormError(null);
    setFormSuccess(null);
  }

  function startEditPressOn(nail: PressOnNailProduct) {
    setActiveKind('Press-On Nails');
    setEditingId(nail.id);
    setProductName(nail.name);
    setSkuText(nail.sku ?? '');
    setPressOnSubCategory(nail.category);
    setDescription(nail.description);
    setPriceText(nail.price !== null ? String(nail.price) : '');
    setDiscountPriceText(
      nail.discount_price !== null && nail.discount_price !== undefined
        ? String(nail.discount_price)
        : ''
    );
    setStockText(String(nail.quantity));
    setAvailability(nail.availability);
    setColours(
      nail.available_colours?.length
        ? nail.available_colours
        : [...NAIL_COLOUR_OPTIONS]
    );
    setDesigns(
      nail.available_designs?.length
        ? nail.available_designs
        : [...NAIL_DESIGN_OPTIONS]
    );
    setGalleryUrls(
      nail.gallery_urls.length > 0 ? nail.gallery_urls : [nail.image_url]
    );
    setIsPublished(nail.is_published);
    setFormError(null);
    setFormSuccess(null);
  }

  async function handleMultiImageUpload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;
    setFormError(null);
    setUploading(true);

    const folder = activeKind === 'Mobile Covers' ? 'covers' : 'press-on';
    const nextUrls = [...galleryUrls];
    for (const file of files) {
      const res = await uploadProductImage(file, folder);
      if (res.error || !res.url) {
        setFormError(res.error ?? 'Could not upload image.');
        break;
      }
      nextUrls.push(res.url);
    }

    setGalleryUrls(nextUrls);
    setUploading(false);
    event.target.value = '';
  }

  async function handleRemovePhoto(url: string) {
    await deleteProductImageFromStorage(url);
    setGalleryUrls((prev) => prev.filter((item) => item !== url));
  }

  function toggleOption<T>(list: T[], val: T, setter: (next: T[]) => void) {
    setter(list.includes(val) ? list.filter((i) => i !== val) : [...list, val]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const cleanName = sanitizePlainText(productName, 120);
    const parsedPrice = parseOptionalPrice(priceText);
    const parsedDiscount = parseOptionalPrice(discountPriceText);
    const parsedQty = parseValidQuantity(stockText);

    if (cleanName.length < 3) {
      setFormError('Product Name must be at least 3 characters.');
      return;
    }
    if (!parsedPrice.valid) {
      setFormError('Price must be a valid non-negative number.');
      return;
    }
    if (!parsedDiscount.valid) {
      setFormError('Discount price must be a valid non-negative number.');
      return;
    }
    if (
      parsedDiscount.value !== null &&
      (parsedPrice.value === null || parsedDiscount.value >= parsedPrice.value)
    ) {
      setFormError('Discount price must be lower than the regular price.');
      return;
    }
    if (parsedQty === null) {
      setFormError('Stock quantity must be 0 or greater.');
      return;
    }
    if (galleryUrls.length === 0) {
      setFormError('Please upload at least one product image.');
      return;
    }

    const now = new Date().toISOString();
    const cleanSku = sanitizePlainText(skuText, 40).toUpperCase() || null;

    if (activeKind === 'Mobile Covers') {
      const existing = covers.find((c) => c.id === editingId);
      const cleanDesign =
        sanitizePlainText(additionalDesign || description, 180) || cleanName;
      const item: MobileCoverProduct = {
        id: existing?.id ?? `cover-${Date.now()}`,
        sku: cleanSku,
        slug:
          existing?.slug ?? `${slugify(cleanName)}-${Date.now().toString(36)}`,
        name: cleanName,
        mobile_model:
          sanitizePlainText(mobileModel, 80) ||
          'Custom Phone Model (Enter Required Model)',
        quantity: parsedQty,
        additional_design: cleanDesign,
        price: parsedPrice.value,
        discount_price: parsedDiscount.value,
        image_url: galleryUrls[0]!,
        gallery_urls: galleryUrls,
        reference_source: existing?.reference_source ?? 'Admin Added',
        is_featured: existing?.is_featured ?? true,
        is_published: isPublished,
        display_order: existing?.display_order ?? covers.length + 1,
        created_at: existing?.created_at ?? now,
        updated_at: now,
      };
      const res = await onSaveCover(item);
      if (!res.ok) {
        setFormError(res.error ?? 'Could not save mobile cover.');
        return;
      }
      setFormSuccess('Mobile Cover saved cleanly in MongoDB.');
      resetForm('Mobile Covers');
      return;
    }

    const existingNail = pressOns.find((p) => p.id === editingId);
    const effective = getEffectiveProductPrice(
      parsedPrice.value,
      parsedDiscount.value
    );
    const nailItem: PressOnNailProduct = {
      id: existingNail?.id ?? `presson-${Date.now()}`,
      sku: cleanSku,
      slug:
        existingNail?.slug ??
        `${slugify(cleanName)}-${Date.now().toString(36)}`,
      name: cleanName,
      category: pressOnSubCategory as PressOnNailCategory,
      description:
        sanitizePlainText(description, 400) ||
        `${cleanName} handcrafted press-on nail set.`,
      price: parsedPrice.value,
      discount_price: parsedDiscount.value,
      customisation_charge: 0,
      price_label: effective !== null ? `₹${effective}` : 'Price on Enquiry',
      quantity: parsedQty,
      availability: parsedQty === 0 ? 'out_of_stock' : availability,
      available_colours: colours.length > 0 ? colours : [...NAIL_COLOUR_OPTIONS],
      available_designs: designs.length > 0 ? designs : [...NAIL_DESIGN_OPTIONS],
      available_shapes: existingNail?.available_shapes ?? [
        'Square',
        'Round',
        'Oval',
        'Almond',
        'Coffin/Ballerina',
        'Stiletto',
      ],
      image_url: galleryUrls[0]!,
      gallery_urls: galleryUrls,
      reference_source: existingNail?.reference_source ?? 'Admin Added',
      is_illustrative: false,
      is_featured: existingNail?.is_featured ?? true,
      is_published: isPublished,
      display_order: existingNail?.display_order ?? pressOns.length + 1,
      created_at: existingNail?.created_at ?? now,
      updated_at: now,
    };

    const res = await onSavePressOn(nailItem);
    if (!res.ok) {
      setFormError(res.error ?? 'Could not save Press-On Nail product.');
      return;
    }
    setFormSuccess('Press-On Nails design saved cleanly in MongoDB.');
    resetForm('Press-On Nails');
  }

  const filteredCovers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return covers;
    return covers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.additional_design.toLowerCase().includes(q) ||
        (c.sku ? c.sku.toLowerCase().includes(q) : false)
    );
  }, [covers, searchQuery]);

  const filteredPressOns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pressOns;
    return pressOns.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.sku ? p.sku.toLowerCase().includes(q) : false)
    );
  }, [pressOns, searchQuery]);

  const displayedList =
    activeKind === 'Mobile Covers' ? filteredCovers : filteredPressOns;

  return (
    <div className="space-y-6">
      {/* Category Switcher Sub-Tabs + Search */}
      <div className="flex flex-col justify-between gap-4 rounded-sm border border-brand-hairline bg-white p-4 shadow-soft sm:flex-row sm:items-center">
        <div
          role="tablist"
          aria-label="Product category manager switcher"
          className="flex flex-wrap gap-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeKind === 'Mobile Covers'}
            onClick={() => resetForm('Mobile Covers')}
            className={`min-h-10 rounded-sm border px-4 py-2 text-xs font-semibold uppercase tracking-[0.08em] cursor-pointer ${
              activeKind === 'Mobile Covers'
                ? 'border-mocha bg-mocha text-white'
                : 'border-mocha/20 bg-ivory text-mocha hover:border-mocha'
            }`}
          >
            Mobile Covers ({covers.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeKind === 'Press-On Nails'}
            onClick={() => resetForm('Press-On Nails')}
            className={`min-h-10 rounded-sm border px-4 py-2 text-xs font-semibold uppercase tracking-[0.08em] cursor-pointer ${
              activeKind === 'Press-On Nails'
                ? 'border-mocha bg-mocha text-white'
                : 'border-mocha/20 bg-ivory text-mocha hover:border-mocha'
            }`}
          >
            Press-On Nails ({pressOns.length})
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-mocha-light" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search products by name..."
            aria-label="Search products"
            className="min-h-10 w-full rounded-sm border border-mocha/20 bg-white pl-9 pr-3 text-sm text-mocha focus:border-champagne focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Product Create / Edit Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-4 rounded-sm border border-gold-hairline bg-white p-5 shadow-soft lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-editorial text-2xl font-semibold text-mocha">
              {editingId ? `Edit ${activeKind}` : `Add ${activeKind}`}
            </h2>
            {editingId && (
              <Button variant="ghost" size="sm" onClick={() => resetForm()}>
                Cancel
              </Button>
            )}
          </div>

          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-sm border border-dusty-rose bg-dusty-rose-soft/60 p-3 text-xs text-mocha"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {formSuccess && (
            <div
              role="status"
              className="rounded-sm border border-champagne bg-champagne-soft/45 p-3 text-xs font-medium text-mocha"
            >
              {formSuccess}
            </div>
          )}

          <TextInput
            id="admin-product-name"
            label="Product Name"
            required
            placeholder={
              activeKind === 'Mobile Covers'
                ? 'e.g. Royal Gold Lotus Mobile Cover'
                : 'e.g. Rose Velvet Pearl Press-On Set'
            }
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
          />

          <TextInput
            id="admin-product-sku"
            label="Product SKU (Optional, Unique)"
            placeholder="e.g. ABN-MC-001"
            maxLength={40}
            value={skuText}
            onChange={(e) => setSkuText(e.target.value.toUpperCase())}
          />

          {activeKind === 'Press-On Nails' ? (
            <SelectField
              id="admin-presson-subcat"
              label="Category"
              value={pressOnSubCategory}
              onChange={(e) => setPressOnSubCategory(e.target.value)}
            >
              {pressOnSubCats.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </SelectField>
          ) : (
            <TextInput
              id="admin-cover-design"
              label="Design Motif / Additional Design"
              placeholder="e.g. Antique Gold Filigree & Ghungroo"
              value={additionalDesign}
              onChange={(e) => setAdditionalDesign(e.target.value)}
            />
          )}

          <TextareaField
            id="admin-product-desc"
            label="Description"
            rows={2}
            placeholder="Concise luxury description shown to shoppers..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="grid grid-cols-3 gap-2.5">
            <TextInput
              id="admin-product-price"
              label="Price (₹)"
              type="number"
              min={0}
              placeholder="Blank = Quote"
              value={priceText}
              onChange={(e) => setPriceText(e.target.value)}
            />
            <TextInput
              id="admin-product-discount"
              label="Discount (₹)"
              type="number"
              min={0}
              placeholder="Optional"
              value={discountPriceText}
              onChange={(e) => setDiscountPriceText(e.target.value)}
            />
            <TextInput
              id="admin-product-stock"
              label="Stock"
              type="number"
              min={0}
              required
              value={stockText}
              onChange={(e) => setStockText(e.target.value)}
            />
          </div>

          {activeKind === 'Press-On Nails' && (
            <>
              <SelectField
                id="admin-product-availability"
                label="Stock Status"
                value={availability}
                onChange={(e) =>
                  setAvailability(e.target.value as ProductAvailability)
                }
              >
                <option value="made_to_order">Made to Order</option>
                <option value="in_stock">In Stock</option>
                <option value="out_of_stock">Out of Stock</option>
              </SelectField>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-mocha">
                  Enabled Colours
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {NAIL_COLOUR_OPTIONS.map((c) => {
                    const active = colours.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => toggleOption(colours, c, setColours)}
                        className={`rounded-sm border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                          active
                            ? 'border-mocha bg-mocha text-white'
                            : 'border-mocha/20 bg-ivory text-mocha-light'
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          <label className="flex items-center gap-2 text-xs font-medium text-mocha cursor-pointer">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4 accent-mocha"
            />
            Published on Customer Website
          </label>

          {/* Multiple Image Upload + Previews */}
          <div className="space-y-2">
            <label
              htmlFor="admin-cover-photo"
              className="block text-xs font-semibold uppercase tracking-[0.14em] text-mocha"
            >
              Product Images (JPG / PNG / WebP, Multiple Supported){' '}
              <span className="text-dusty-rose">*</span>
            </label>
            <label
              htmlFor="admin-cover-photo"
              className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-sm border border-dashed border-mocha/35 bg-ivory/60 px-4 py-2 text-xs font-medium text-mocha hover:border-mocha"
            >
              <Upload className="h-4 w-4 text-champagne" />
              {uploading ? 'Uploading to Cloudinary...' : 'Upload Product Photos'}
            </label>
            <input
              id="admin-cover-photo"
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void handleMultiImageUpload(e)}
              className="sr-only"
            />

            {galleryUrls.length > 0 && (
              <div className="flex flex-wrap gap-2.5 pt-1">
                {galleryUrls.map((url) => (
                  <div
                    key={url}
                    className="relative h-20 w-20 overflow-hidden rounded-sm border border-brand-hairline bg-ivory-warm"
                  >
                    <SafeImage
                      src={url}
                      fallbackCategory={
                        activeKind === 'Mobile Covers' ? 'cover' : 'nail'
                      }
                      alt="Product upload preview"
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      aria-label="Delete Photo"
                      onClick={() => void handleRemovePhoto(url)}
                      className="absolute right-1 top-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-mocha shadow-soft hover:bg-dusty-rose-soft cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={uploading}
            className="w-full"
          >
            <Plus className="h-4 w-4" />
            {editingId ? 'Save Product Changes' : `Add ${activeKind}`}
          </Button>
        </form>

        {/* Product List Column */}
        <div className="space-y-4 lg:col-span-7">
          {displayedList.length === 0 ? (
            <EmptyState
              title="No Products Found"
              description="Add a new product on the left or clear your search filter."
            />
          ) : (
            displayedList.map((product) => {
              const isCover = activeKind === 'Mobile Covers';
              const effectivePrice = getEffectiveProductPrice(
                product.price,
                product.discount_price
              );
              const hasDiscount =
                product.price !== null &&
                effectivePrice !== null &&
                effectivePrice < product.price;

              return (
                <article
                  key={product.id}
                  className="flex flex-col gap-4 rounded-sm border border-brand-hairline bg-white p-4 shadow-soft sm:flex-row sm:items-center"
                >
                  <div className="h-24 w-24 shrink-0 overflow-hidden rounded-sm border border-brand-hairline bg-ivory-warm p-1">
                    <SafeImage
                      src={product.image_url}
                      fallbackCategory={isCover ? 'cover' : 'nail'}
                      alt={product.name}
                      className={`h-full w-full ${
                        isCover ? 'object-contain' : 'object-cover'
                      }`}
                    />
                  </div>

                  <div className="flex-1 space-y-1 text-sm">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge tone={product.is_published ? 'gold' : 'neutral'}>
                        {product.is_published ? 'Published' : 'Hidden'}
                      </Badge>
                      {product.sku && (
                        <Badge tone="ivory">SKU: {product.sku}</Badge>
                      )}
                      {!isCover && (
                        <Badge tone="ivory">
                          {(product as PressOnNailProduct).category}
                        </Badge>
                      )}
                      {product.quantity <= 0 ? (
                        <Badge tone="rose">Out of Stock</Badge>
                      ) : !isCover ? (
                        <Badge tone="rose">
                          {formatAvailabilityLabel(
                            (product as PressOnNailProduct).availability
                          )}
                        </Badge>
                      ) : (
                        <Badge tone="mocha">In Stock ({product.quantity})</Badge>
                      )}
                    </div>

                    <h3 className="font-editorial text-xl font-semibold text-mocha">
                      {product.name}
                    </h3>
                    <p className="text-xs text-mocha">
                      Price:{' '}
                      <strong>
                        {formatInrPrice(effectivePrice, 'Price on Enquiry')}
                      </strong>
                      {hasDiscount && (
                        <span className="ml-1.5 text-mocha-light line-through">
                          {formatInrPrice(product.price)}
                        </span>
                      )}{' '}
                      &bull; Stock: <strong>{product.quantity}</strong> &bull;
                      Photos: {product.gallery_urls.length || 1}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        isCover
                          ? startEditCover(product as MobileCoverProduct)
                          : startEditPressOn(product as PressOnNailProduct)
                      }
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        const toggled = {
                          ...product,
                          is_published: !product.is_published,
                          updated_at: new Date().toISOString(),
                        };
                        if (isCover) {
                          void onSaveCover(toggled as MobileCoverProduct);
                        } else {
                          void onSavePressOn(toggled as PressOnNailProduct);
                        }
                      }}
                    >
                      {product.is_published ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" />
                          Hide
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" />
                          Publish
                        </>
                      )}
                    </Button>

                    {confirmDeleteId === product.id ? (
                      <>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            if (isCover) {
                              void onDeleteCover(product.id);
                            } else {
                              void onDeletePressOn(product.id);
                            }
                            setConfirmDeleteId(null);
                          }}
                        >
                          Confirm Delete
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete ${product.name}`}
                        onClick={() => setConfirmDeleteId(product.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-dusty-rose" />
                      </Button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * MANAGE CATEGORIES PANEL
 * ========================================================================== */
export function AdminCategoriesSection({
  settings,
  onSaveSettings,
}: {
  settings: BusinessSettings;
  onSaveSettings: (
    next: Partial<BusinessSettings>
  ) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [pressOnCats, setPressOnCats] = useState<string[]>(
    settings.press_on_categories?.length
      ? settings.press_on_categories
      : [...PRESS_ON_NAIL_CATEGORIES]
  );
  const [coverCats, setCoverCats] = useState<string[]>(
    settings.mobile_cover_categories?.length
      ? settings.mobile_cover_categories
      : ['Traditional Mobile Covers']
  );
  const [newPressOnCat, setNewPressOnCat] = useState('');
  const [newCoverCat, setNewCoverCat] = useState('');
  const [deliveryChargeText, setDeliveryChargeText] = useState(
    String(settings.delivery_charge_amount ?? 50)
  );
  const [freeThresholdText, setFreeThresholdText] = useState(
    String(settings.free_delivery_threshold ?? 0)
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSaveCategories() {
    setStatusMsg(null);
    setSaving(true);
    const res = await onSaveSettings({
      press_on_categories: pressOnCats,
      mobile_cover_categories: coverCats,
      delivery_charge_amount: Math.max(0, Number(deliveryChargeText) || 0),
      free_delivery_threshold: Math.max(0, Number(freeThresholdText) || 0),
    });
    setSaving(false);
    setStatusMsg(
      res.ok
        ? 'Product categories and delivery charges updated in MongoDB.'
        : res.error ?? 'Could not update categories & billing settings.'
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-sm border border-brand-hairline bg-white p-5 shadow-soft">
        <h2 className="font-editorial text-[22px] font-semibold text-mocha sm:text-2xl">
          Manage Product Categories
        </h2>
        <p className="mt-1 text-xs text-mocha-light">
          Customise Press-On Nails and Mobile Cover collection filters shown to
          shoppers and inside Product Management.
        </p>
        {statusMsg && (
          <p className="mt-3 rounded-sm border border-champagne bg-champagne-soft/45 px-3 py-2 text-xs font-medium text-mocha">
            {statusMsg}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-sm border border-gold-hairline bg-white p-5 shadow-soft">
          <h3 className="font-editorial text-xl font-semibold text-mocha">
            Press-On Nails Categories
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Add new press-on category..."
              value={newPressOnCat}
              onChange={(e) => setNewPressOnCat(e.target.value)}
              className="min-h-10 flex-1 rounded-sm border border-mocha/20 bg-white px-3 text-sm text-mocha focus:border-champagne focus:outline-none"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const clean = sanitizePlainText(newPressOnCat, 60);
                if (clean && !pressOnCats.includes(clean)) {
                  setPressOnCats((prev) => [...prev, clean]);
                }
                setNewPressOnCat('');
              }}
            >
              Add
            </Button>
          </div>
          <ul className="space-y-2">
            {pressOnCats.map((cat) => (
              <li
                key={cat}
                className="flex items-center justify-between rounded-sm border border-brand-hairline bg-ivory/60 px-3 py-2 text-xs font-medium text-mocha"
              >
                <span>{cat}</span>
                {pressOnCats.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${cat}`}
                    onClick={() =>
                      setPressOnCats((prev) => prev.filter((c) => c !== cat))
                    }
                    className="text-mocha-light hover:text-dusty-rose cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-4 rounded-sm border border-gold-hairline bg-white p-5 shadow-soft">
          <h3 className="font-editorial text-xl font-semibold text-mocha">
            Traditional Mobile Covers Categories
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Add new mobile cover category..."
              value={newCoverCat}
              onChange={(e) => setNewCoverCat(e.target.value)}
              className="min-h-10 flex-1 rounded-sm border border-mocha/20 bg-white px-3 text-sm text-mocha focus:border-champagne focus:outline-none"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const clean = sanitizePlainText(newCoverCat, 60);
                if (clean && !coverCats.includes(clean)) {
                  setCoverCats((prev) => [...prev, clean]);
                }
                setNewCoverCat('');
              }}
            >
              Add
            </Button>
          </div>
          <ul className="space-y-2">
            {coverCats.map((cat) => (
              <li
                key={cat}
                className="flex items-center justify-between rounded-sm border border-brand-hairline bg-ivory/60 px-3 py-2 text-xs font-medium text-mocha"
              >
                <span>{cat}</span>
                {coverCats.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remove ${cat}`}
                    onClick={() =>
                      setCoverCats((prev) => prev.filter((c) => c !== cat))
                    }
                    className="text-mocha-light hover:text-dusty-rose cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="space-y-4 rounded-sm border border-gold-hairline bg-white p-5 shadow-soft">
        <h3 className="font-editorial text-xl font-semibold text-mocha">
          Order Delivery Charges
        </h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextInput
            id="settings-delivery-fee"
            label="Standard Delivery Charge (₹)"
            type="number"
            min={0}
            value={deliveryChargeText}
            onChange={(e) => setDeliveryChargeText(e.target.value)}
          />
          <TextInput
            id="settings-free-threshold"
            label="Free Delivery Above (₹, 0 = always charge)"
            type="number"
            min={0}
            value={freeThresholdText}
            onChange={(e) => setFreeThresholdText(e.target.value)}
          />
        </div>
      </div>

      <Button
        type="button"
        variant="primary"
        size="md"
        disabled={saving}
        onClick={() => void handleSaveCategories()}
      >
        {saving ? 'Saving Settings...' : 'Save Category & Delivery Settings'}
      </Button>
    </div>
  );
}

/* ============================================================================
 * SERVICES & APPOINTMENTS PANELS (PRESERVED STUDIO OPERATIONS)
 * ========================================================================== */
export function AdminServicesSection({
  services,
  onSave,
  onDelete,
}: {
  services: StudioService[];
  onSave: (item: StudioService) => Promise<{ ok: boolean; error?: string }>;
  onDelete: (id: string) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] =
    useState<AppointmentCategory>('Hair Styling');
  const [priceText, setPriceText] = useState('');
  const [durationText, setDurationText] = useState('60');
  const [description, setDescription] = useState('');
  const [locations, setLocations] = useState<ServiceLocation[]>([
    ...SERVICE_LOCATIONS,
  ]);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  function startCreate() {
    setEditingId(null);
    setName('');
    setCategory('Hair Styling');
    setPriceText('');
    setDurationText('60');
    setDescription('');
    setLocations([...SERVICE_LOCATIONS]);
    setError(null);
  }

  function startEdit(svc: StudioService) {
    setEditingId(svc.id);
    setName(svc.name);
    setCategory(svc.appointment_category);
    setPriceText(svc.price !== null ? String(svc.price) : '');
    setDurationText(String(svc.duration_minutes));
    setDescription(svc.description);
    setLocations([...svc.available_locations]);
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const cleanName = sanitizePlainText(name, 90);
    const parsedPrice = parseOptionalPrice(priceText);
    const duration = Number.parseInt(durationText, 10);

    if (cleanName.length < 3) {
      setError('Service name must be at least 3 characters.');
      return;
    }
    if (!parsedPrice.valid) {
      setError('Price must be a valid non-negative number.');
      return;
    }

    const existing = services.find((s) => s.id === editingId);
    const now = new Date().toISOString();

    const item: StudioService = {
      id: existing?.id ?? `svc-${Date.now()}`,
      slug: existing?.slug ?? `${slugify(cleanName)}-${Date.now().toString(36)}`,
      name: cleanName,
      appointment_category: category,
      sub_category: existing?.sub_category ?? category,
      description: sanitizePlainText(description, 400),
      price: parsedPrice.value,
      price_label: parsedPrice.value !== null ? `₹${parsedPrice.value}` : null,
      duration_minutes:
        Number.isFinite(duration) && duration >= 15 ? duration : 60,
      available_locations: locations,
      image_url: existing?.image_url ?? null,
      is_featured: existing?.is_featured ?? false,
      is_published: existing?.is_published ?? true,
      display_order: existing?.display_order ?? services.length + 1,
      created_at: existing?.created_at ?? now,
      updated_at: now,
    };

    const res = await onSave(item);
    if (!res.ok) {
      setError(res.error ?? 'Could not save studio service.');
      return;
    }
    startCreate();
  }

  function toggleLoc(loc: ServiceLocation) {
    setLocations((prev) =>
      prev.includes(loc) ? prev.filter((l) => l !== loc) : [...prev, loc]
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 rounded-sm border border-gold-hairline bg-white p-5 shadow-soft lg:col-span-5"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-editorial text-2xl font-semibold text-mocha">
            {editingId ? 'Edit Studio Service' : 'Add Studio Service'}
          </h2>
          {editingId && (
            <Button variant="ghost" size="sm" onClick={startCreate}>
              Cancel
            </Button>
          )}
        </div>

        {error && (
          <p role="alert" className="text-xs font-medium text-dusty-rose">
            {error}
          </p>
        )}

        <TextInput
          id="admin-svc-name"
          label="Service Name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <SelectField
          id="admin-svc-cat"
          label="Appointment Category"
          value={category}
          onChange={(e) => setCategory(e.target.value as AppointmentCategory)}
        >
          {APPOINTMENT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </SelectField>

        <div className="grid grid-cols-2 gap-3">
          <TextInput
            id="admin-svc-price"
            label="Price (₹)"
            type="number"
            min={0}
            placeholder="Blank = Quote"
            value={priceText}
            onChange={(e) => setPriceText(e.target.value)}
          />
          <TextInput
            id="admin-svc-duration"
            label="Duration (mins)"
            type="number"
            min={15}
            value={durationText}
            onChange={(e) => setDurationText(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {SERVICE_LOCATIONS.map((loc) => (
            <button
              key={loc}
              type="button"
              onClick={() => toggleLoc(loc)}
              className={`inline-flex min-h-9 items-center gap-1 rounded-sm border px-3 py-1 text-xs font-medium cursor-pointer ${
                locations.includes(loc)
                  ? 'border-mocha bg-mocha text-white'
                  : 'border-mocha/20 bg-ivory text-mocha'
              }`}
            >
              {locations.includes(loc) && <Check className="h-3 w-3 text-champagne" />}
              {loc}
            </button>
          ))}
        </div>

        <TextareaField
          id="admin-svc-desc"
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />

        <Button type="submit" variant="primary" size="md" className="w-full">
          <Plus className="h-4 w-4" />
          {editingId ? 'Save Service' : 'Add Service'}
        </Button>
      </form>

      <div className="space-y-4 lg:col-span-7">
        {services.map((svc) => (
          <article
            key={svc.id}
            className="flex flex-col justify-between gap-3 rounded-sm border border-brand-hairline bg-white p-5 shadow-soft sm:flex-row sm:items-center"
          >
            <div className="space-y-1">
              <Badge tone="gold">{svc.appointment_category}</Badge>
              <h3 className="font-editorial text-xl font-semibold text-mocha">
                {svc.name}
              </h3>
              <p className="text-xs font-semibold text-mocha">
                {formatInrPrice(svc.price, 'Price on Consultation')} &bull;{' '}
                {svc.duration_minutes} mins
              </p>
              <p className="inline-flex items-center gap-1 text-[11px] text-mocha-light">
                <MapPin className="h-3 w-3 text-champagne" />
                {svc.available_locations.join(' • ') || 'All areas'}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => startEdit(svc)}>
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
              {confirmDeleteId === svc.id ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      void onDelete(svc.id);
                      setConfirmDeleteId(null);
                    }}
                  >
                    Confirm
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmDeleteId(null)}
                  >
                    Cancel
                  </Button>
                </>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmDeleteId(svc.id)}
                >
                  <Trash2 className="h-3.5 w-3.5 text-dusty-rose" />
                </Button>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function AdminAppointmentsSection({
  appointments,
  onUpdateStatus,
}: {
  appointments: Appointment[];
  onUpdateStatus: (
    id: string,
    status: AppointmentStatus,
    adminNotes?: string
  ) => Promise<{ ok: boolean; error?: string }>;
}) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | AppointmentCategory>(
    'All'
  );
  const [statusFilter, setStatusFilter] = useState<'All' | AppointmentStatus>(
    'All'
  );
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appointments.filter((apt) => {
      if (categoryFilter !== 'All' && apt.appointment_category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== 'All' && apt.status !== statusFilter) return false;
      if (q) {
        const matches =
          apt.customer_name.toLowerCase().includes(q) ||
          apt.customer_phone.toLowerCase().includes(q) ||
          (apt.customer_email ?? '').toLowerCase().includes(q) ||
          (apt.customer_address ?? '').toLowerCase().includes(q) ||
          apt.booking_reference.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [appointments, categoryFilter, searchQuery, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 rounded-sm border border-brand-hairline bg-white p-5 sm:grid-cols-3">
        <TextInput
          id="admin-apt-search"
          label="Search Appointments"
          placeholder="Customer name, phone, email, address..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <SelectField
          id="admin-apt-category"
          label="Filter by Service"
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as 'All' | AppointmentCategory)
          }
        >
          <option value="All">All Services</option>
          {APPOINTMENT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </SelectField>
        <SelectField
          id="admin-apt-status"
          label="Filter by Status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'All' | AppointmentStatus)
          }
        >
          <option value="All">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="completed">Completed</option>
          <option value="rejected">Rejected</option>
          <option value="cancelled">Cancelled</option>
        </SelectField>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No Matching Appointments"
          description="Customer appointment bookings will appear here."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((apt) => (
            <article
              key={apt.id}
              className="flex flex-col justify-between gap-4 rounded-sm border border-brand-hairline bg-white p-5 shadow-soft lg:flex-row lg:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="gold">{apt.appointment_category}</Badge>
                  <Badge
                    tone={
                      apt.status === 'confirmed' || apt.status === 'completed'
                        ? 'mocha'
                        : apt.status === 'rejected' || apt.status === 'cancelled'
                          ? 'neutral'
                          : 'rose'
                    }
                  >
                    {apt.status}
                  </Badge>
                  <span className="font-mono text-xs text-mocha-light">
                    {apt.booking_reference}
                  </span>
                </div>
                <h3 className="font-editorial text-2xl font-semibold text-mocha">
                  {apt.customer_name} &bull; {apt.customer_phone}
                </h3>
                {apt.customer_email && (
                  <p className="text-xs text-mocha-light">
                    <strong className="text-mocha">Email:</strong> {apt.customer_email}
                  </p>
                )}
                {apt.customer_address && (
                  <p className="text-xs text-mocha">
                    <strong>Address:</strong> {apt.customer_address}
                  </p>
                )}
                <p className="text-xs text-mocha-light">
                  Date: <strong>{apt.appointment_date}</strong> &bull; Time:{' '}
                  <strong>{apt.time_slot}</strong>
                  {apt.message ? ` • Notes: ${apt.message}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {(['confirmed', 'completed', 'rejected', 'cancelled'] as const).map(
                  (nextStatus) => (
                    <Button
                      key={nextStatus}
                      variant={apt.status === nextStatus ? 'primary' : 'outline'}
                      size="sm"
                      disabled={apt.status === nextStatus}
                      onClick={() => void onUpdateStatus(apt.id, nextStatus)}
                    >
                      {nextStatus}
                    </Button>
                  )
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
