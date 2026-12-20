import orderModel from "../models/orderModel.js";
import Order from "../models/orderModel.js";
import User from "../models/userModel.js";

export const getDashboardStats = async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments();
    const totalUsers = await User.countDocuments();
    const orders = await Order.find();

    const totalRevenue = orders.reduce(
      (sum, order) => sum + (order.amount || 0),
      0
    );

    const now = new Date();
    const last30Days = new Date();
    last30Days.setDate(now.getDate() - 30);

    const prev30Days = new Date();
    prev30Days.setDate(now.getDate() - 60);

    const recentOrders = orders.filter((o) => {
      const orderDate = new Date(o.createdAt || o.date);
      return !isNaN(orderDate) && orderDate >= last30Days;
    });

    const previousOrders = orders.filter((o) => {
      const orderDate = new Date(o.createdAt || o.date);
      return !isNaN(orderDate) && orderDate >= prev30Days && orderDate < last30Days;
    });

    const recentRevenue = recentOrders.reduce(
      (sum, o) => sum + (o.amount || 0),
      0
    );

    const previousRevenue = previousOrders.reduce(
      (sum, o) => sum + (o.amount || 0),
      0
    );

    let revenueGrowth = 0;

    if (previousRevenue === 0) {
      revenueGrowth = recentRevenue === 0 ? 0 : 100;
    } else {
      revenueGrowth = ((recentRevenue - previousRevenue) / previousRevenue) * 100;
    }

    const uniqueUsersWithOrders = await Order.aggregate([
      { $match: { userId: { $ne: null } } },
      { $group: { _id: "$userId" } }
    ]);

    let conversionRate = 0;
    if (totalUsers > 0) {
      conversionRate = Math.min((uniqueUsersWithOrders.length / totalUsers) * 100, 100);
    }

    res.json({
      totalRevenue,
      totalOrders,
      totalUsers,
      avgOrderValue: totalOrders > 0 ? totalRevenue / totalOrders : 0,
      revenueGrowth: Number(revenueGrowth.toFixed(2)),
      conversionRate: Number(conversionRate.toFixed(2)),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching dashboard stats" });
  }
};

export const getSalesData = async (req, res) => {
  try {
    const { type } = req.query;
    const orders = await orderModel.find();
    const salesMap = {};

    orders.forEach(order => {
      let d;

      if (order.createdAt instanceof Date) {
        d = order.createdAt;
      } else if (order.createdAt?.$date) {
        d = new Date(order.createdAt.$date);
      } else if (order.date) {
        d = new Date(order.date);
      }

      if (!d || isNaN(d)) return;

      let key;
      if (type === "year") {
        key = d.getFullYear().toString();
      } else if (type === "month") {
        key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      } else if (type === "week") {
        key = `${d.getFullYear()}-W${String(Math.ceil(d.getDate() / 7)).padStart(2, '0')}`;
      } else {
        key = d.toISOString().split("T")[0];
      }

      if (!salesMap[key]) {
        salesMap[key] = { label: key, sales: 0, timestamp: d.getTime() };
      }
      salesMap[key].sales += (order.amount || 0);
      salesMap[key].timestamp = Math.min(salesMap[key].timestamp, d.getTime());
    });

    const finalResult = Object.values(salesMap)
      .sort((a, b) => a.timestamp - b.timestamp)
      .map(({ label, sales }) => ({ label, sales }));

    res.json(finalResult);
  } catch (error) {
    console.error("SALES ERROR:", error);
    res.status(500).json({ error: error.message });
  }
};

export const getTopProducts = async (req, res) => {
  try {
    const orders = await Order.find();
    const productMap = {};

    orders.forEach(order => {
      (order.items || []).forEach(item => {
        const key = String(item._id || item.name || "unknown");
        const qty = Number(item.quantity || 0);
        const price = Number(item.price || 0);
        if (!productMap[key]) {
          productMap[key] = {
            name: item.name,
            totalSold: 0,
            revenue: 0
          };
        }
        productMap[key].totalSold += qty;
        productMap[key].revenue += price * qty;
      });
    });

    const allProducts = Object.values(productMap);
    const totalProductRevenue = allProducts.reduce((sum, p) => sum + p.revenue, 0);

    const result = allProducts
      .sort((a, b) => b.totalSold - a.totalSold)
      .slice(0, 5)
      .map(p => ({
        ...p,
        revenue: Math.round(p.revenue),
        revenueShare: totalProductRevenue > 0
          ? Number(((p.revenue / totalProductRevenue) * 100).toFixed(1))
          : 0
      }));

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const getOrderStatusStats = async (req, res) => {
  try {
    const orders = await orderModel.find();
    const statusCount = {};

    orders.forEach((order) => {
      const status = order.status || "Unknown";
      statusCount[status] = (statusCount[status] || 0) + 1;
    });

    const result = Object.keys(statusCount).map((key) => ({
      status: key,
      value: statusCount[key],
    }));

    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server error" });
  }
};

export const getCategoryStats = async (req, res) => {
  try {
    const result = await Order.aggregate([
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.category",
          totalRevenue: {
            $sum: { $multiply: ["$items.price", "$items.quantity"] }
          },
          totalQuantity: { $sum: "$items.quantity" }
        }
      }
    ]);

    const totalRevenue = result.reduce((sum, item) => sum + item.totalRevenue, 0);

    const finalData = result.map(item => ({
      category: item._id,
      revenue: item.totalRevenue,
      quantity: item.totalQuantity,
      percentage: totalRevenue > 0
        ? ((item.totalRevenue / totalRevenue) * 100).toFixed(1)
        : 0
    }));

    res.json(finalData);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching category stats" });
  }
};

export const getCustomerSegments = async (req, res) => {
  try {
    const users = await Order.aggregate([
      { $match: { userId: { $nin: [null, ""] } } },
      {
        $group: {
          _id: "$userId",
          totalSpent: { $sum: { $ifNull: ["$amount", 0] } },
          orderCount: { $sum: 1 }
        }
      }
    ]);

    const totalCustomers = users.length;
    const overallRevenue = users.reduce((sum, u) => sum + (u.totalSpent || 0), 0);
    const avgCustomerSpend = totalCustomers > 0 ? overallRevenue / totalCustomers : 0;

    // Dynamic thresholds anchored to realistic food-order minimums
    const highThreshold = Math.max(1000, Math.round(avgCustomerSpend * 1.5));
    const mediumThreshold = Math.max(400, Math.round(avgCustomerSpend * 0.75));

    const segments = {
      high: { users: 0, revenue: 0, orders: 0 },
      medium: { users: 0, revenue: 0, orders: 0 },
      low: { users: 0, revenue: 0, orders: 0 }
    };

    users.forEach(u => {
      const spent = u.totalSpent || 0;
      if (spent >= highThreshold) {
        segments.high.users++;
        segments.high.revenue += spent;
        segments.high.orders += u.orderCount;
      } else if (spent >= mediumThreshold) {
        segments.medium.users++;
        segments.medium.revenue += spent;
        segments.medium.orders += u.orderCount;
      } else {
        segments.low.users++;
        segments.low.revenue += spent;
        segments.low.orders += u.orderCount;
      }
    });

    const format = (seg) => ({
      users: seg.users,
      userPercent:
        totalCustomers > 0
          ? Number(((seg.users / totalCustomers) * 100).toFixed(1))
          : 0,
      revenue: Math.round(seg.revenue),
      revenuePercent:
        overallRevenue > 0
          ? Number(((seg.revenue / overallRevenue) * 100).toFixed(1))
          : 0,
      avgSpend:
        seg.users > 0
          ? Math.round(seg.revenue / seg.users)
          : 0,
      avgOrders:
        seg.users > 0
          ? Number((seg.orders / seg.users).toFixed(1))
          : 0
    });

    res.json({
      high: format(segments.high),
      medium: format(segments.medium),
      low: format(segments.low),
      summary: {
        totalCustomers,
        totalRevenue: Math.round(overallRevenue),
        avgCustomerSpend: Math.round(avgCustomerSpend),
        highThreshold,
        mediumThreshold
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching customer segments" });
  }
};

export const getPaymentStats = async (req, res) => {
  try {
    const result = await Order.aggregate([
      { $match: { paymentMethod: { $exists: true, $ne: "" } } },
      {
        $group: {
          _id: {
            $cond: [
              { $in: ["$paymentMethod", ["UPI", "Online", "Online Payment"]] },
              "Online Payment",
              "$paymentMethod"
            ]
          },
          revenue: { $sum: "$amount" },
          orders: { $sum: 1 }
        }
      },
      {
        $project: {
          _id: 0,
          method: "$_id",
          revenue: 1,
          orders: 1
        }
      },
      { $sort: { revenue: -1 } }
    ]);

    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching payment stats" });
  }
};
