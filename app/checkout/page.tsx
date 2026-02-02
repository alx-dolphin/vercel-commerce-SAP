import { getCart } from "lib/sap-commerce";
import { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Complete your purchase",
};

export default async function CheckoutPage() {
  const cart = await getCart();

  // If no cart or empty cart, redirect to home
  if (!cart || cart.lines.length === 0) {
    redirect("/");
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6 lg:max-w-7xl lg:px-8">
      <h1 className="mb-8 text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
        Checkout
      </h1>

      <div className="lg:grid lg:grid-cols-12 lg:gap-x-12 xl:gap-x-16">
        {/* Order Summary */}
        <div className="lg:col-span-7">
          <div className="rounded-lg border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-black">
            <h2 className="mb-4 text-lg font-medium text-gray-900 dark:text-white">
              Order Summary
            </h2>

            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {cart.lines.map((item) => (
                <li
                  key={item.id}
                  className="flex py-6"
                >
                  <div className="h-24 w-24 flex-shrink-0 overflow-hidden rounded-md border border-neutral-200 dark:border-neutral-800">
                    {item.merchandise.product.featuredImage?.url ? (
                      <img
                        src={item.merchandise.product.featuredImage.url}
                        alt={item.merchandise.product.title}
                        className="h-full w-full object-cover object-center"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-neutral-100 dark:bg-neutral-900">
                        <span className="text-xs text-neutral-500">
                          No image
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="ml-4 flex flex-1 flex-col">
                    <div>
                      <div className="flex justify-between text-base font-medium text-gray-900 dark:text-white">
                        <h3>{item.merchandise.product.title}</h3>
                        <p className="ml-4">
                          {item.cost.totalAmount.currencyCode}{" "}
                          {parseFloat(item.cost.totalAmount.amount).toFixed(2)}
                        </p>
                      </div>
                      {item.merchandise.title !== "Default" && (
                        <p className="mt-1 text-sm text-neutral-500">
                          {item.merchandise.title}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-1 items-end justify-between text-sm">
                      <p className="text-neutral-500">Qty {item.quantity}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Order Total & Checkout Form */}
        <div className="mt-10 lg:col-span-5 lg:mt-0">
          <div className="rounded-lg border border-neutral-200 bg-white p-6 dark:border-neutral-800 dark:bg-black">
            <h2 className="mb-4 text-lg font-medium text-gray-900 dark:text-white">
              Order Total
            </h2>

            <dl className="space-y-4">
              <div className="flex items-center justify-between">
                <dt className="text-sm text-neutral-600 dark:text-neutral-400">
                  Subtotal
                </dt>
                <dd className="text-sm font-medium text-gray-900 dark:text-white">
                  {cart.cost.subtotalAmount.currencyCode}{" "}
                  {parseFloat(cart.cost.subtotalAmount.amount).toFixed(2)}
                </dd>
              </div>

              <div className="flex items-center justify-between border-t border-neutral-200 pt-4 dark:border-neutral-800">
                <dt className="text-base font-medium text-gray-900 dark:text-white">
                  Total
                </dt>
                <dd className="text-base font-medium text-gray-900 dark:text-white">
                  {cart.cost.totalAmount.currencyCode}{" "}
                  {parseFloat(cart.cost.totalAmount.amount).toFixed(2)}
                </dd>
              </div>
            </dl>

            <div className="mt-6">
              <p className="mb-4 text-center text-sm text-neutral-500 dark:text-neutral-400">
                SAP Commerce Cloud checkout integration required.
              </p>
              <p className="mb-4 text-center text-sm text-neutral-500 dark:text-neutral-400">
                Implement your checkout flow using SAP Commerce checkout APIs.
              </p>
              <Link
                href="/search"
                className="block w-full rounded-md bg-neutral-900 px-4 py-3 text-center text-sm font-medium text-white shadow-sm hover:bg-neutral-800 dark:bg-white dark:text-black dark:hover:bg-neutral-200"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
