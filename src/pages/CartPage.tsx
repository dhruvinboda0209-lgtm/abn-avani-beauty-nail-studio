import { useState } from 'react';
import {
  ArrowRight,
  Minus,
  Pencil,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button, LinkButton } from '@/components/ui/Button';
import { Container } from '@/components/ui/Container';
import { SelectField, TextInput, TextareaField } from '@/components/ui/FormFields';
import { SafeImage } from '@/components/ui/SafeImage';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { EmptyState } from '@/components/ui/StateViews';
import { useAuth } from '@/context/authStore';
import { useCart } from '@/context/cartStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import {
  NAIL_COLOUR_OPTIONS,
  NAIL_DESIGN_OPTIONS,
  NAIL_SHAPE_OPTIONS,
} from '@/lib/constants';
import { formatInrPrice, sanitizePlainText } from '@/lib/validation';
import {
  computeCartItemLineTotal,
  formatCustomisationSummary,
} from '@/services/orderService';
import type {
  CartItem,
  NailColourOption,
  NailDesignOption,
  NailShapeOption,
  ProductCustomisation,
} from '@/types';

export function CartPage() {
  useDocumentTitle('Shopping Cart');

  const { isAuthenticated } = useAuth();
  const {
    items,
    cartTotal,
    updateQuantity,
    updateCustomisation,
    removeFromCart,
  } = useCart();

  const checkoutPath = isAuthenticated
    ? '/checkout'
    : `/login?redirect=${encodeURIComponent('/checkout')}`;

  const [editingCartItemId, setEditingCartItemId] = useState<string | null>(
    null
  );

  return (
    <>
      <section className="border-b border-brand-hairline bg-white py-9 sm:py-14">
        <Container>
          <SectionHeader
            as="h1"
            align="left"
            eyebrow="ABN Shopping Bag"
            title="Your Shopping Cart"
            subtitle="Review your customised Traditional Mobile Covers and Press-On Nails before proceeding to checkout."
          />
        </Container>
      </section>

      <section className="py-8 sm:py-14">
        <Container>
          {items.length === 0 ? (
            <EmptyState
              title="Your Shopping Cart Is Empty"
              description="Explore our handcrafted Traditional Mobile Covers and custom Press-On Nails to add customised creations to your bag."
              action={
                <>
                  <LinkButton to="/mobile-covers" variant="primary" size="md">
                    Browse Mobile Covers
                  </LinkButton>
                  <LinkButton to="/press-on-nails" variant="outline" size="md">
                    Browse Press-On Nails
                  </LinkButton>
                </>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Line Items */}
              <div className="space-y-4 lg:col-span-8">
                {items.map((item) => {
                  const lineTotal = computeCartItemLineTotal(item);
                  const customLines = formatCustomisationSummary(
                    item.customisation
                  );
                  const isEditing = editingCartItemId === item.cartItemId;

                  return (
                    <article
                      key={item.cartItemId}
                      className="abn-fade-up rounded-sm border border-brand-hairline bg-white p-4 shadow-soft transition-shadow duration-300 hover:shadow-card sm:p-5"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:gap-5">
                        <Link
                          to={
                            item.productCategory === 'Mobile Covers'
                              ? `/mobile-covers/${item.productSlug}`
                              : `/press-on-nails/${item.productSlug}`
                          }
                          className="h-28 w-24 shrink-0 overflow-hidden rounded-sm border border-brand-hairline bg-ivory-warm p-1.5 sm:h-32 sm:w-28"
                        >
                          <SafeImage
                            src={item.productImage}
                            fallbackCategory={
                              item.productCategory === 'Mobile Covers'
                                ? 'cover'
                                : 'nail'
                            }
                            alt={item.productName}
                            className="h-full w-full object-contain"
                          />
                        </Link>

                        <div className="flex-1 space-y-2.5">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <Badge tone="gold">{item.productCategory}</Badge>
                              <h2 className="mt-1.5 font-editorial text-xl font-semibold text-mocha sm:text-2xl">
                                {item.productName}
                              </h2>
                            </div>
                            <p className="text-base font-semibold text-mocha">
                              {formatInrPrice(lineTotal, 'Price on Enquiry')}
                            </p>
                          </div>

                          <ul className="space-y-1 text-xs text-mocha-light">
                            {customLines.map((line) => (
                              <li key={line}>{line}</li>
                            ))}
                            <li>
                              Unit Price:{' '}
                              <strong className="text-mocha">
                                {formatInrPrice(
                                  item.unitPrice,
                                  'Price on Enquiry'
                                )}
                              </strong>
                              {item.originalUnitPrice !== null &&
                                item.originalUnitPrice !== undefined &&
                                item.unitPrice !== null &&
                                item.originalUnitPrice > item.unitPrice && (
                                  <span className="ml-2 text-mocha-light line-through">
                                    {formatInrPrice(item.originalUnitPrice)}
                                  </span>
                                )}
                            </li>
                          </ul>

                          {/* Controls: Qty, Edit Customisation, Remove */}
                          <div className="flex flex-wrap items-center gap-3 pt-2">
                            <div className="inline-flex h-10 items-center rounded-sm border border-mocha/25 bg-ivory/60">
                              <button
                                type="button"
                                aria-label={`Decrease quantity for ${item.productName}`}
                                disabled={item.quantity <= 1}
                                onClick={() =>
                                  updateQuantity(
                                    item.cartItemId,
                                    item.quantity - 1
                                  )
                                }
                                className="inline-flex h-10 w-9 items-center justify-center text-mocha transition-[background-color,transform] duration-150 hover:bg-ivory active:scale-90 disabled:opacity-40 cursor-pointer"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span
                                key={item.quantity}
                                className="abn-pop-subtle min-w-8 text-center text-xs font-semibold text-mocha"
                              >
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`Increase quantity for ${item.productName}`}
                                disabled={item.quantity >= item.availableStock}
                                onClick={() =>
                                  updateQuantity(
                                    item.cartItemId,
                                    item.quantity + 1
                                  )
                                }
                                className="inline-flex h-10 w-9 items-center justify-center text-mocha transition-[background-color,transform] duration-150 hover:bg-ivory active:scale-90 disabled:opacity-40 cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setEditingCartItemId(
                                  isEditing ? null : item.cartItemId
                                )
                              }
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              {isEditing
                                ? 'Close Editor'
                                : 'Edit Customisation'}
                            </Button>

                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Remove ${item.productName} from cart`}
                              onClick={() => removeFromCart(item.cartItemId)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-dusty-rose" />
                              Remove
                            </Button>
                          </div>
                        </div>
                      </div>

                      {isEditing && (
                        <CartCustomisationEditor
                          item={item}
                          onSave={(nextCustom) => {
                            updateCustomisation(item.cartItemId, nextCustom);
                            setEditingCartItemId(null);
                          }}
                        />
                      )}
                    </article>
                  );
                })}
              </div>

              {/* Cart Summary Sidebar */}
              <aside className="lg:col-span-4">
                <div className="sticky top-24 space-y-5 rounded-sm border border-gold-hairline bg-white p-6 shadow-card">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="h-5 w-5 text-champagne" />
                    <h2 className="font-editorial text-2xl font-semibold text-mocha">
                      Cart Summary
                    </h2>
                  </div>

                  <dl className="space-y-2.5 border-y border-brand-hairline py-4 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-mocha-light">Items</dt>
                      <dd className="font-medium text-mocha">
                        {items.reduce((s, i) => s + i.quantity, 0)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-base font-semibold">
                      <dt className="text-mocha">Total Cart Value</dt>
                      <dd
                        key={cartTotal ?? 'null'}
                        data-testid="cart-total-value"
                        className="abn-pop-subtle text-mocha"
                      >
                        {formatInrPrice(
                          cartTotal,
                          'Calculated on Studio Quote'
                        )}
                      </dd>
                    </div>
                  </dl>

                  <div className="space-y-3">
                    <LinkButton
                      to={checkoutPath}
                      variant="primary"
                      size="lg"
                      className="w-full"
                    >
                      Proceed to Checkout
                      <ArrowRight className="h-4 w-4" />
                    </LinkButton>
                    <LinkButton
                      to="/mobile-covers"
                      variant="outline"
                      size="md"
                      className="w-full"
                    >
                      Continue Shopping
                    </LinkButton>
                  </div>
                </div>
              </aside>
            </div>
          )}
        </Container>
      </section>
    </>
  );
}

function CartCustomisationEditor({
  item,
  onSave,
}: {
  item: CartItem;
  onSave: (customisation: ProductCustomisation) => void;
}) {
  const [coverModel, setCoverModel] = useState(
    item.customisation.kind === 'cover' ? item.customisation.mobileModel : ''
  );
  const [coverNotes, setCoverNotes] = useState(
    item.customisation.kind === 'cover'
      ? item.customisation.customisationRequirements
      : ''
  );

  const [colour, setColour] = useState<NailColourOption>(
    item.customisation.kind === 'press_on' ? item.customisation.colour : 'Pink'
  );
  const [customColour, setCustomColour] = useState(
    item.customisation.kind === 'press_on'
      ? item.customisation.customColour
      : ''
  );
  const [designStyle, setDesignStyle] = useState<NailDesignOption>(
    item.customisation.kind === 'press_on'
      ? item.customisation.designStyle
      : 'Bridal'
  );
  const [customDesignNote, setCustomDesignNote] = useState(
    item.customisation.kind === 'press_on'
      ? item.customisation.customDesignNote
      : ''
  );
  const [shape, setShape] = useState<NailShapeOption>(
    item.customisation.kind === 'press_on' ? item.customisation.shape : 'Almond'
  );
  const [nailNotes, setNailNotes] = useState(
    item.customisation.kind === 'press_on'
      ? item.customisation.additionalRequirements
      : ''
  );
  const [err, setErr] = useState<string | null>(null);

  function handleSave() {
    if (item.customisation.kind === 'cover') {
      const cleanModel = sanitizePlainText(coverModel, 80);
      if (cleanModel.length < 2) {
        setErr('Mobile model is required.');
        return;
      }
      onSave({
        kind: 'cover',
        mobileModel: cleanModel,
        customisationRequirements: sanitizePlainText(coverNotes, 400),
      });
      return;
    }

    if (colour === 'Custom Colour' && sanitizePlainText(customColour, 60).length < 2) {
      setErr('Please enter your custom colour.');
      return;
    }

    onSave({
      kind: 'press_on',
      colour,
      customColour: sanitizePlainText(customColour, 60),
      designStyle,
      customDesignNote: sanitizePlainText(customDesignNote, 120),
      shape,
      additionalRequirements: sanitizePlainText(nailNotes, 400),
    });
  }

  return (
    <div className="abn-fade-up mt-4 space-y-4 rounded-sm border border-gold-hairline bg-ivory p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-champagne">
        Edit Customisation Details
      </p>
      {err && (
        <p role="alert" className="text-xs font-medium text-dusty-rose">
          {err}
        </p>
      )}

      {item.customisation.kind === 'cover' ? (
        <div className="space-y-3">
          <TextInput
            id={`edit-model-${item.cartItemId}`}
            label="Mobile Model"
            required
            value={coverModel}
            onChange={(e) => setCoverModel(e.target.value)}
          />
          <TextareaField
            id={`edit-notes-${item.cartItemId}`}
            label="Customisation Requirements"
            value={coverNotes}
            onChange={(e) => setCoverNotes(e.target.value)}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <SelectField
            id={`edit-colour-${item.cartItemId}`}
            label="Colour"
            value={colour}
            onChange={(e) => setColour(e.target.value as NailColourOption)}
          >
            {NAIL_COLOUR_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectField>

          <SelectField
            id={`edit-design-${item.cartItemId}`}
            label="Design Style"
            value={designStyle}
            onChange={(e) => setDesignStyle(e.target.value as NailDesignOption)}
          >
            {NAIL_DESIGN_OPTIONS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </SelectField>

          <SelectField
            id={`edit-shape-${item.cartItemId}`}
            label="Nail Shape"
            value={shape}
            onChange={(e) => setShape(e.target.value as NailShapeOption)}
          >
            {NAIL_SHAPE_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </SelectField>

          {colour === 'Custom Colour' && (
            <div className="sm:col-span-3">
              <TextInput
                id={`edit-custom-colour-${item.cartItemId}`}
                label="Custom Colour"
                value={customColour}
                onChange={(e) => setCustomColour(e.target.value)}
              />
            </div>
          )}

          <div className="sm:col-span-3">
            <TextInput
              id={`edit-design-note-${item.cartItemId}`}
              label="Additional Design Note"
              value={customDesignNote}
              onChange={(e) => setCustomDesignNote(e.target.value)}
            />
          </div>

          <div className="sm:col-span-3">
            <TextareaField
              id={`edit-nail-notes-${item.cartItemId}`}
              label="Additional Requirements"
              value={nailNotes}
              onChange={(e) => setNailNotes(e.target.value)}
            />
          </div>
        </div>
      )}

      <Button type="button" variant="primary" size="sm" onClick={handleSave}>
        Save Customisation
      </Button>
    </div>
  );
}
