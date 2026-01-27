"""
データベースモデル定義
自動生成されたSQLAlchemyモデル
"""
from app import db
from datetime import datetime


class User(db.Model):
    """
    ユーザーモデル
    """
    __tablename__ = 'users'

    id = db.Column(db.Integer, primary_key=True)
    login_id = db.Column(db.String(50))
    password_hash = db.Column(db.String(255))
    full_name = db.Column(db.String(100))
    email = db.Column(db.String(256))
    status = db.Column(db.String(20), default='ACTIVE')
    created_at = db.Column(db.DateTime)
    created_by = db.Column(db.Integer)
    updated_at = db.Column(db.DateTime)
    updated_by = db.Column(db.Integer)
    deleted_at = db.Column(db.DateTime, nullable=True, default='NULL')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __repr__(self):
        return f'<User {self.id}>'

class Order(db.Model):
    """
    注文モデル
    """
    __tablename__ = 'orders'

    id = db.Column(db.Integer, primary_key=True)
    order_id = db.Column(db.Integer)
    order_number = db.Column(db.String(20))
    ordered_at = db.Column(db.DateTime)
    status = db.Column(db.String(20), default='PENDING')
    total_amount = db.Column(db.Float)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __repr__(self):
        return f'<Order {self.id}>'

class OrderDetail(db.Model):
    """
    注文明細モデル
    """
    __tablename__ = 'order_details'

    id = db.Column(db.Integer, primary_key=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __repr__(self):
        return f'<OrderDetail {self.id}>'

class Product(db.Model):
    """
    商品モデル
    """
    __tablename__ = 'products'

    id = db.Column(db.Integer, primary_key=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __repr__(self):
        return f'<Product {self.id}>'

