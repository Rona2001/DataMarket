import { useState, useEffect, useCallback } from 'react'
import { datasetApi, purchaseApi, Dataset, Purchase, DatasetListResponse, getApiError } from '@/lib/services'

// ── Browse datasets ───────────────────────────────────────────────────────────
export function useDatasets(params: {
  page?: number
  search?: string
  category?: string
  max_price?: number
  free_only?: boolean
} = {}) {
  const [data, setData] = useState<DatasetListResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetch = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await datasetApi.browse(params)
      setData(res)
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setLoading(false)
    }
  }, [JSON.stringify(params)])

  useEffect(() => { fetch() }, [fetch])

  return { data, loading, error, refetch: fetch }
}

// ── Single dataset ────────────────────────────────────────────────────────────
export function useDataset(id: string) {
  const [dataset, setDataset] = useState<Dataset | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    datasetApi.getById(id)
      .then(setDataset)
      .catch((err) => setError(getApiError(err)))
      .finally(() => setLoading(false))
  }, [id])

  return { dataset, loading, error }
}

// ── My datasets (seller) ──────────────────────────────────────────────────────
export function useMyDatasets() {
  const [datasets, setDatasets] = useState<Dataset[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetch = useCallback(async () => {
    setLoading(true)
    try {
      const res = await datasetApi.getMine()
      setDatasets(res)
    } catch (err) {
      setError(getApiError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetch() }, [fetch])

  return { datasets, loading, error, refetch: fetch }
}

// ── My purchases (buyer) ──────────────────────────────────────────────────────
export function useMyPurchases() {
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    purchaseApi.list()
      .then(setPurchases)
      .catch((err) => setError(getApiError(err)))
      .finally(() => setLoading(false))
  }, [])

  return { purchases, loading, error }
}

// ── Purchase a dataset ────────────────────────────────────────────────────────
export function usePurchase() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const purchase = async (datasetId: string) => {
    setLoading(true)
    setError(null)
    try {
      const result = await purchaseApi.initiate(datasetId)
      return result
    } catch (err) {
      const msg = getApiError(err)
      setError(msg)
      throw new Error(msg)
    } finally {
      setLoading(false)
    }
  }

  return { purchase, loading, error }
}

// ── Download a purchased dataset ──────────────────────────────────────────────
export function useDownload() {
  const [loading, setLoading] = useState(false)

  const download = async (purchaseId: string) => {
    setLoading(true)
    try {
      const result = await purchaseApi.getDownloadUrl(purchaseId)
      const url = result.download_url || result.signed_url
      // Open signed URL in new tab
      window.open(url, '_blank')
    } catch (err) {
      alert(getApiError(err))
    } finally {
      setLoading(false)
    }
  }

  return { download, loading }
}
